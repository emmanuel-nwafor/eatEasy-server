import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { AuthService, authService } from '../services/auth.service';
import { OtpService, otpService } from '../services/otp.service';
import { EmailService, emailService } from '../services/email.service';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/api-error';
import { UserRole, OtpPurpose } from '../types';

export const allowedSelfRegistrationRoles = z.enum([
  UserRole.CUSTOMER,
  UserRole.RESTAURANT,
  UserRole.RIDER,
]);

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
  phone: z.string().optional(),
  role: allowedSelfRegistrationRoles.default(UserRole.CUSTOMER),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(1, 'Google ID token is required'),
  role: allowedSelfRegistrationRoles.optional(),
});

export const sendOtpSchema = z.object({
  destination: z.string().min(3, 'Destination (email or phone) is required'),
  purpose: z.nativeEnum(OtpPurpose),
});

export const verifyOtpSchema = z.object({
  destination: z.string().min(3, 'Destination (email or phone) is required'),
  code: z.string().length(6, 'OTP must be exactly 6 digits'),
  purpose: z.nativeEnum(OtpPurpose),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const setPinSchema = z.object({
  pin: z.string().length(4, 'PIN must be exactly 4 digits').regex(/^\d{4}$/, 'PIN must contain digits only'),
});

export const verifyPinSchema = z.object({
  pin: z.string().length(4, 'PIN must be exactly 4 digits').regex(/^\d{4}$/, 'PIN must contain digits only'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().min(7).optional(),
  avatar: z.string().url().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export const resetPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
  code: z.string().length(6, 'Reset code must be exactly 6 digits'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const emailVerifySendSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export const emailVerifySchema = z.object({
  email: z.string().email('Invalid email address'),
  code: z.string().length(6, 'Verification code must be exactly 6 digits'),
});

export const addAddressSchema = z.object({
  label: z.string().optional(),
  street: z.string().min(1, 'Street address is required'),
  city: z.string().default('Enugu'),
  state: z.string().default('Enugu'),
  postalCode: z.string().optional(),
  isDefault: z.boolean().optional(),
});

export class AuthController extends BaseController {
  constructor(
    private readonly authSvc: AuthService = authService,
    private readonly otpSvc: OtpService = otpService,
    private readonly mailer: EmailService = emailService,
    private readonly userRepo: UserRepository = userRepository
  ) {
    super();
    this.register = this.register.bind(this);
    this.login = this.login.bind(this);
    this.googleAuth = this.googleAuth.bind(this);
    this.refreshToken = this.refreshToken.bind(this);
    this.getProfile = this.getProfile.bind(this);
    this.logout = this.logout.bind(this);
    this.sendOtp = this.sendOtp.bind(this);
    this.verifyOtp = this.verifyOtp.bind(this);
    this.setPin = this.setPin.bind(this);
    this.verifyPin = this.verifyPin.bind(this);
    this.updateProfile = this.updateProfile.bind(this);
    this.addAddress = this.addAddress.bind(this);
    this.deleteAddress = this.deleteAddress.bind(this);
    this.forgotPassword = this.forgotPassword.bind(this);
    this.resetPassword = this.resetPassword.bind(this);
    this.sendEmailVerification = this.sendEmailVerification.bind(this);
    this.verifyEmail = this.verifyEmail.bind(this);
  }

  public async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authSvc.register(req.body);

      // Welcome email is best-effort: registration must not fail if email is down.
      this.mailer
        .sendWelcome({
          to: result.user.email,
          name: result.user.name,
          role: result.user.role,
        })
        .catch((error: any) => console.warn('[Email] Welcome email failed:', error?.message));

      this.sendCreated(res, result, 'Registration successful. Wallet initialized.');
    } catch (error) {
      next(error);
    }
  }

  public async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      const result = await this.authSvc.login(email, password);
      this.sendSuccess(res, result, 'Login successful');
    } catch (error) {
      next(error);
    }
  }

  public async googleAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authSvc.loginWithGoogle(req.body);
      this.sendSuccess(res, result, 'Google authentication successful');
    } catch (error) {
      next(error);
    }
  }

  public async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body;
      const result = await this.authSvc.refreshToken(refreshToken);
      this.sendSuccess(res, result, 'Token refreshed successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const result = await this.authSvc.getProfile(userId);
      this.sendSuccess(res, result, 'Profile retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const token = req.token || (req.headers.authorization?.split(' ')[1] as string);
      const refreshToken = req.body?.refreshToken;
      await this.authSvc.logout(userId, token, refreshToken);
      this.sendSuccess(res, null, 'Logged out successfully. Authentication token revoked.');
    } catch (error) {
      next(error);
    }
  }

  public async sendOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.otpSvc.sendOtp(req.body);
      this.sendSuccess(res, result, 'Verification code dispatched successfully');
    } catch (error) {
      next(error);
    }
  }

  public async verifyOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.otpSvc.verifyOtp(req.body);
      this.sendSuccess(res, result, 'Verification code verified successfully');
    } catch (error) {
      next(error);
    }
  }

  public async setPin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      await this.authSvc.setTransactionPin(userId, req.body.pin);
      this.sendSuccess(res, { hasSetPin: true }, 'Transaction PIN set successfully');
    } catch (error) {
      next(error);
    }
  }

  public async verifyPin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const isValid = await this.authSvc.verifyTransactionPin(userId, req.body.pin);
      this.sendSuccess(res, { valid: isValid }, 'Transaction PIN verified');
    } catch (error) {
      next(error);
    }
  }

  public async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const user = await this.authSvc.updateProfile(userId, req.body);
      this.sendSuccess(res, user, 'Profile updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async addAddress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const addresses = await this.authSvc.addAddress(userId, req.body);
      this.sendCreated(res, addresses, 'Address added successfully');
    } catch (error) {
      next(error);
    }
  }

  public async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const email = req.body.email.toLowerCase().trim();
      const user = await this.userRepo.findByEmail(email);

      if (user) {
        await this.otpSvc.sendOtp({ destination: email, purpose: OtpPurpose.PASSWORD_RESET });
      }

      // Always return the same message so the endpoint does not reveal accounts.
      this.sendSuccess(
        res,
        { message: 'If the email exists, a reset code has been sent.' },
        'Password reset code requested'
      );
    } catch (error) {
      next(error);
    }
  }

  public async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const email = req.body.email.toLowerCase().trim();
      const { code, password } = req.body;

      await this.otpSvc.verifyOtp({
        destination: email,
        code,
        purpose: OtpPurpose.PASSWORD_RESET,
      });

      const user = await this.userRepo.findByEmail(email);
      if (!user) {
        throw ApiError.notFound('Account not found');
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      await this.userRepo.updateById(user._id as any, { $set: { password: hashedPassword } });

      this.sendSuccess(res, { message: 'Password updated successfully' }, 'Password reset successful');
    } catch (error) {
      next(error);
    }
  }

  public async sendEmailVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const email = req.body.email.toLowerCase().trim();
      const user = await this.userRepo.findByEmail(email);
      if (!user) {
        throw ApiError.badRequest('No account is registered with this email');
      }
      if (user.isVerified) {
        this.sendSuccess(res, { message: 'Email is already verified' }, 'Email already verified');
        return;
      }

      await this.otpSvc.sendOtp({ destination: email, purpose: OtpPurpose.REGISTRATION });
      this.sendSuccess(res, { message: 'Verification code sent' }, 'Verification code sent');
    } catch (error) {
      next(error);
    }
  }

  public async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const email = req.body.email.toLowerCase().trim();
      const { code } = req.body;

      await this.otpSvc.verifyOtp({
        destination: email,
        code,
        purpose: OtpPurpose.REGISTRATION,
      });

      const user = await this.userRepo.findByEmail(email);
      if (!user) {
        throw ApiError.notFound('Account not found');
      }

      await this.userRepo.updateById(user._id as any, { $set: { isVerified: true } });
      this.sendSuccess(res, { verified: true }, 'Email verified successfully');
    } catch (error) {
      next(error);
    }
  }

  public async deleteAddress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user.userId;
      const addressId = req.params.id as string;
      const addresses = await this.authSvc.deleteAddress(userId, addressId);
      this.sendSuccess(res, addresses, 'Address removed successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
