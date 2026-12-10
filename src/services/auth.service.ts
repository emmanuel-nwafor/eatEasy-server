import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { WalletService, walletService } from './wallet.service';
import { RedisService, redisService } from './redis.service';
import { ReferralService, referralService } from './referral.service';
import { config } from '../config/env';
import { ApiError } from '../utils/api-error';
import {
  ICreateUserInput,
  IAuthResponse,
  IJwtPayload,
  IUser,
  UserRole,
  IGoogleAuthInput,
  IRefreshTokenResponse,
  IUpdateProfileInput,
  IAddress,
} from '../types';

export interface IAuthService {
  register(input: ICreateUserInput): Promise<IAuthResponse>;
  login(email: string, password: string): Promise<IAuthResponse>;
  loginWithGoogle(input: IGoogleAuthInput): Promise<IAuthResponse>;
  refreshToken(token: string): Promise<IRefreshTokenResponse>;
  getProfile(userId: string): Promise<{ user: IUser; wallet: any }>;
  logout(userId: string, token: string, refreshToken?: string): Promise<void>;
  setTransactionPin(userId: string, pin: string): Promise<boolean>;
  verifyTransactionPin(userId: string, pin: string): Promise<boolean>;
  updateProfile(userId: string, input: IUpdateProfileInput): Promise<IUser>;
  addAddress(userId: string, address: IAddress): Promise<IAddress[]>;
  deleteAddress(userId: string, addressId: string): Promise<IAddress[]>;
}

export class AuthService implements IAuthService {
  private readonly googleClient: OAuth2Client;

  constructor(
    private readonly userRepo: UserRepository = userRepository,
    private readonly walletSvc: WalletService = walletService,
    private readonly redisSvc: RedisService = redisService,
    private readonly referralSvc: ReferralService = referralService
  ) {
    this.googleClient = new OAuth2Client(config.google.clientId);
  }

  public async register(input: ICreateUserInput): Promise<IAuthResponse> {
    const { name, email, password, phone, role } = input;

    const existingUser = await this.userRepo.findByEmail(email);
    if (existingUser) {
      throw ApiError.conflict('An account with this email address already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password || 'password123', salt);

    if (role === UserRole.ADMIN) {
      throw ApiError.forbidden('Self-registration with administrator privileges is strictly prohibited');
    }

    const userReferralCode = this.referralSvc.generateReferralCode(name);

    const user = await this.userRepo.create({
      name,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      phone,
      role: role || UserRole.CUSTOMER,
      avatar: input.avatar,
      referralCode: userReferralCode,
    } as any);

    // Initialize user wallet upon registration
    await this.walletSvc.getOrCreateWallet(user._id as any);

    // Process incoming referral invitation if provided
    if (input.referralCode) {
      await this.referralSvc.createReferralOnSignup(user._id.toString(), input.referralCode);
    }

    const token = this.generateToken(user);
    const refreshToken = this.generateRefreshToken(user);

    return {
      user: {
        id: user._id as any,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
      },
      token,
      refreshToken,
    };
  }

  public async login(email: string, password: string): Promise<IAuthResponse> {
    const user = await this.userRepo.findByEmailWithPassword(email);
    if (!user || !user.password) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (user.isBlocked) {
      throw ApiError.forbidden('Your account has been suspended by administration');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    await this.walletSvc.getOrCreateWallet(user._id as any);

    const token = this.generateToken(user);
    const refreshToken = this.generateRefreshToken(user);

    return {
      user: {
        id: user._id as any,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
      },
      token,
      refreshToken,
    };
  }

  public async loginWithGoogle(input: IGoogleAuthInput): Promise<IAuthResponse> {
    let payload: any;
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: input.idToken,
        audience: config.google.clientId,
      });
      payload = ticket.getPayload();
    } catch (err: any) {
      throw ApiError.unauthorized(`Invalid Google ID token: ${err.message}`);
    }

    if (!payload || !payload.email) {
      throw ApiError.unauthorized('Google token payload is invalid or missing email');
    }

    const googleId = payload.sub;
    const email = payload.email.toLowerCase().trim();
    const name = payload.name || payload.email.split('@')[0];
    const avatar = payload.picture;

    // Check if user exists by googleId or email
    let user = await this.userRepo.findByGoogleId(googleId);
    if (!user) {
      user = await this.userRepo.findByEmail(email);
      if (user) {
        if (!user.googleId) {
          user.googleId = googleId;
          if (!user.avatar && avatar) {
            user.avatar = avatar;
          }
          user.isVerified = true;
          await user.save();
        }
      } else {
        if (input.role === UserRole.ADMIN) {
          throw ApiError.forbidden('Administrator accounts cannot be created via public OAuth signup');
        }

        user = await this.userRepo.create({
          name,
          email,
          googleId,
          role: input.role || UserRole.CUSTOMER,
          avatar,
          isVerified: true,
          isOnline: false,
          isBlocked: false,
          addresses: [],
        } as any);
      }
    }

    if (user.isBlocked) {
      throw ApiError.forbidden('Your account has been suspended by administration');
    }

    await this.walletSvc.getOrCreateWallet(user._id as any);
    const token = this.generateToken(user);
    const refreshToken = this.generateRefreshToken(user);

    return {
      user: {
        id: user._id as any,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
      },
      token,
      refreshToken,
    };
  }

  public async refreshToken(token: string): Promise<IRefreshTokenResponse> {
    if (!token) {
      throw ApiError.badRequest('Refresh token is required');
    }

    const isBlacklisted = await this.redisSvc.isTokenBlacklisted(token);
    if (isBlacklisted) {
      throw ApiError.unauthorized('Refresh token has been revoked');
    }

    let decoded: IJwtPayload;
    try {
      decoded = jwt.verify(token, config.jwt.refreshSecret) as IJwtPayload;
    } catch (err: any) {
      if (err.name === 'TokenExpiredError') {
        throw ApiError.unauthorized('Refresh token has expired. Please log in again.');
      }
      throw ApiError.unauthorized('Invalid refresh token');
    }

    const user = await this.userRepo.findById(decoded.userId);
    if (!user) {
      throw ApiError.unauthorized('User associated with this token no longer exists');
    }

    if (user.isBlocked) {
      throw ApiError.forbidden('Your account has been suspended by administration');
    }

    // Invalidate old refresh token (token rotation)
    await this.redisSvc.blacklistToken(token, 604800);

    const newAccessToken = this.generateToken(user);
    const newRefreshToken = this.generateRefreshToken(user);

    return {
      token: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  public async getProfile(userId: string): Promise<{ user: IUser; wallet: any }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    const wallet = await this.walletSvc.getBalance(user._id as any);

    return { user, wallet };
  }

  public async logout(userId: string, token: string, refreshToken?: string): Promise<void> {
    // Blacklist access token in Redis for 7 days (604,800 seconds)
    await this.redisSvc.blacklistToken(token, 604800);

    // Blacklist refresh token if provided
    if (refreshToken) {
      await this.redisSvc.blacklistToken(refreshToken, 604800);
    }

    await this.redisSvc.setUserOffline(userId);
  }

  public async setTransactionPin(userId: string, pin: string): Promise<boolean> {
    if (!/^\d{4}$/.test(pin)) {
      throw ApiError.badRequest('Transaction PIN must be exactly 4 digits');
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPin = await bcrypt.hash(pin, salt);

    const user = await this.userRepo.updateById(userId, {
      $set: {
        transactionPin: hashedPin,
        hasSetPin: true,
      },
    });

    if (!user) {
      throw ApiError.notFound('User not found');
    }

    return true;
  }

  public async verifyTransactionPin(userId: string, pin: string): Promise<boolean> {
    const user = await this.userRepo.findByIdWithPin(userId);
    if (!user || !user.transactionPin) {
      throw ApiError.badRequest('Transaction PIN has not been set yet');
    }

    const isMatch = await bcrypt.compare(pin, user.transactionPin);
    if (!isMatch) {
      throw ApiError.badRequest('Invalid transaction PIN');
    }

    return true;
  }

  public async updateProfile(userId: string, input: IUpdateProfileInput): Promise<IUser> {
    const updateData: any = {};
    if (input.name) updateData.name = input.name.trim();
    if (input.phone) updateData.phone = input.phone.trim();
    if (input.avatar) updateData.avatar = input.avatar;

    const user = await this.userRepo.updateById(userId, { $set: updateData });
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    return user;
  }

  public async addAddress(userId: string, address: IAddress): Promise<IAddress[]> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (address.isDefault) {
      user.addresses.forEach((a) => (a.isDefault = false));
    } else if (user.addresses.length === 0) {
      address.isDefault = true;
    }

    user.addresses.push(address);
    await user.save();
    return user.addresses;
  }

  public async deleteAddress(userId: string, addressId: string): Promise<IAddress[]> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    user.addresses = user.addresses.filter((a: any) => a._id?.toString() !== addressId);
    await user.save();
    return user.addresses;
  }

  private generateToken(user: IUser): string {
    const payload: IJwtPayload = {
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    return jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn as any,
    });
  }

  private generateRefreshToken(user: IUser): string {
    const payload: IJwtPayload = {
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    return jwt.sign(payload, config.jwt.refreshSecret, {
      expiresIn: config.jwt.refreshExpiresIn as any,
    });
  }
}

export const authService = new AuthService();
