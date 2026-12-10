"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.AuthService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const google_auth_library_1 = require("google-auth-library");
const user_repository_1 = require("../repositories/user.repository");
const wallet_service_1 = require("./wallet.service");
const redis_service_1 = require("./redis.service");
const referral_service_1 = require("./referral.service");
const env_1 = require("../config/env");
const api_error_1 = require("../utils/api-error");
const types_1 = require("../types");
class AuthService {
    userRepo;
    walletSvc;
    redisSvc;
    referralSvc;
    googleClient;
    constructor(userRepo = user_repository_1.userRepository, walletSvc = wallet_service_1.walletService, redisSvc = redis_service_1.redisService, referralSvc = referral_service_1.referralService) {
        this.userRepo = userRepo;
        this.walletSvc = walletSvc;
        this.redisSvc = redisSvc;
        this.referralSvc = referralSvc;
        this.googleClient = new google_auth_library_1.OAuth2Client(env_1.config.google.clientId);
    }
    async register(input) {
        const { name, email, password, phone, role } = input;
        const existingUser = await this.userRepo.findByEmail(email);
        if (existingUser) {
            throw api_error_1.ApiError.conflict('An account with this email address already exists');
        }
        const salt = await bcryptjs_1.default.genSalt(10);
        const hashedPassword = await bcryptjs_1.default.hash(password || 'password123', salt);
        if (role === types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('Self-registration with administrator privileges is strictly prohibited');
        }
        const userReferralCode = this.referralSvc.generateReferralCode(name);
        const user = await this.userRepo.create({
            name,
            email: email.toLowerCase().trim(),
            password: hashedPassword,
            phone,
            role: role || types_1.UserRole.CUSTOMER,
            avatar: input.avatar,
            referralCode: userReferralCode,
        });
        // Initialize user wallet upon registration
        await this.walletSvc.getOrCreateWallet(user._id);
        // Process incoming referral invitation if provided
        if (input.referralCode) {
            await this.referralSvc.createReferralOnSignup(user._id.toString(), input.referralCode);
        }
        const token = this.generateToken(user);
        const refreshToken = this.generateRefreshToken(user);
        return {
            user: {
                id: user._id,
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
    async login(email, password) {
        const user = await this.userRepo.findByEmailWithPassword(email);
        if (!user || !user.password) {
            throw api_error_1.ApiError.unauthorized('Invalid email or password');
        }
        if (user.isBlocked) {
            throw api_error_1.ApiError.forbidden('Your account has been suspended by administration');
        }
        const isMatch = await bcryptjs_1.default.compare(password, user.password);
        if (!isMatch) {
            throw api_error_1.ApiError.unauthorized('Invalid email or password');
        }
        await this.walletSvc.getOrCreateWallet(user._id);
        const token = this.generateToken(user);
        const refreshToken = this.generateRefreshToken(user);
        return {
            user: {
                id: user._id,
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
    async loginWithGoogle(input) {
        let payload;
        try {
            const ticket = await this.googleClient.verifyIdToken({
                idToken: input.idToken,
                audience: env_1.config.google.clientId,
            });
            payload = ticket.getPayload();
        }
        catch (err) {
            throw api_error_1.ApiError.unauthorized(`Invalid Google ID token: ${err.message}`);
        }
        if (!payload || !payload.email) {
            throw api_error_1.ApiError.unauthorized('Google token payload is invalid or missing email');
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
            }
            else {
                if (input.role === types_1.UserRole.ADMIN) {
                    throw api_error_1.ApiError.forbidden('Administrator accounts cannot be created via public OAuth signup');
                }
                user = await this.userRepo.create({
                    name,
                    email,
                    googleId,
                    role: input.role || types_1.UserRole.CUSTOMER,
                    avatar,
                    isVerified: true,
                    isOnline: false,
                    isBlocked: false,
                    addresses: [],
                });
            }
        }
        if (user.isBlocked) {
            throw api_error_1.ApiError.forbidden('Your account has been suspended by administration');
        }
        await this.walletSvc.getOrCreateWallet(user._id);
        const token = this.generateToken(user);
        const refreshToken = this.generateRefreshToken(user);
        return {
            user: {
                id: user._id,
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
    async refreshToken(token) {
        if (!token) {
            throw api_error_1.ApiError.badRequest('Refresh token is required');
        }
        const isBlacklisted = await this.redisSvc.isTokenBlacklisted(token);
        if (isBlacklisted) {
            throw api_error_1.ApiError.unauthorized('Refresh token has been revoked');
        }
        let decoded;
        try {
            decoded = jsonwebtoken_1.default.verify(token, env_1.config.jwt.refreshSecret);
        }
        catch (err) {
            if (err.name === 'TokenExpiredError') {
                throw api_error_1.ApiError.unauthorized('Refresh token has expired. Please log in again.');
            }
            throw api_error_1.ApiError.unauthorized('Invalid refresh token');
        }
        const user = await this.userRepo.findById(decoded.userId);
        if (!user) {
            throw api_error_1.ApiError.unauthorized('User associated with this token no longer exists');
        }
        if (user.isBlocked) {
            throw api_error_1.ApiError.forbidden('Your account has been suspended by administration');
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
    async getProfile(userId) {
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw api_error_1.ApiError.notFound('User not found');
        }
        const wallet = await this.walletSvc.getBalance(user._id);
        return { user, wallet };
    }
    async logout(userId, token, refreshToken) {
        // Blacklist access token in Redis for 7 days (604,800 seconds)
        await this.redisSvc.blacklistToken(token, 604800);
        // Blacklist refresh token if provided
        if (refreshToken) {
            await this.redisSvc.blacklistToken(refreshToken, 604800);
        }
        await this.redisSvc.setUserOffline(userId);
    }
    generateToken(user) {
        const payload = {
            userId: user._id.toString(),
            email: user.email,
            role: user.role,
        };
        return jsonwebtoken_1.default.sign(payload, env_1.config.jwt.secret, {
            expiresIn: env_1.config.jwt.expiresIn,
        });
    }
    generateRefreshToken(user) {
        const payload = {
            userId: user._id.toString(),
            email: user.email,
            role: user.role,
        };
        return jsonwebtoken_1.default.sign(payload, env_1.config.jwt.refreshSecret, {
            expiresIn: env_1.config.jwt.refreshExpiresIn,
        });
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
//# sourceMappingURL=auth.service.js.map