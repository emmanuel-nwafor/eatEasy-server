"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = exports.AuthController = exports.refreshTokenSchema = exports.verifyOtpSchema = exports.sendOtpSchema = exports.googleAuthSchema = exports.loginSchema = exports.registerSchema = exports.allowedSelfRegistrationRoles = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const auth_service_1 = require("../services/auth.service");
const otp_service_1 = require("../services/otp.service");
const types_1 = require("../types");
exports.allowedSelfRegistrationRoles = zod_1.z.enum([
    types_1.UserRole.CUSTOMER,
    types_1.UserRole.RESTAURANT,
    types_1.UserRole.RIDER,
]);
exports.registerSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, 'Name must be at least 2 characters'),
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z
        .string()
        .min(8, 'Password must be at least 8 characters long')
        .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
        .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
        .regex(/[0-9]/, 'Password must contain at least one number')
        .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
    phone: zod_1.z.string().optional(),
    role: exports.allowedSelfRegistrationRoles.default(types_1.UserRole.CUSTOMER),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().email('Invalid email address'),
    password: zod_1.z.string().min(1, 'Password is required'),
});
exports.googleAuthSchema = zod_1.z.object({
    idToken: zod_1.z.string().min(1, 'Google ID token is required'),
    role: exports.allowedSelfRegistrationRoles.optional(),
});
exports.sendOtpSchema = zod_1.z.object({
    destination: zod_1.z.string().min(3, 'Destination (email or phone) is required'),
    purpose: zod_1.z.nativeEnum(types_1.OtpPurpose),
});
exports.verifyOtpSchema = zod_1.z.object({
    destination: zod_1.z.string().min(3, 'Destination (email or phone) is required'),
    code: zod_1.z.string().length(6, 'OTP must be exactly 6 digits'),
    purpose: zod_1.z.nativeEnum(types_1.OtpPurpose),
});
exports.refreshTokenSchema = zod_1.z.object({
    refreshToken: zod_1.z.string().min(1, 'Refresh token is required'),
});
class AuthController extends base_controller_1.BaseController {
    authSvc;
    otpSvc;
    constructor(authSvc = auth_service_1.authService, otpSvc = otp_service_1.otpService) {
        super();
        this.authSvc = authSvc;
        this.otpSvc = otpSvc;
        this.register = this.register.bind(this);
        this.login = this.login.bind(this);
        this.googleAuth = this.googleAuth.bind(this);
        this.refreshToken = this.refreshToken.bind(this);
        this.getProfile = this.getProfile.bind(this);
        this.logout = this.logout.bind(this);
        this.sendOtp = this.sendOtp.bind(this);
        this.verifyOtp = this.verifyOtp.bind(this);
    }
    async register(req, res, next) {
        try {
            const result = await this.authSvc.register(req.body);
            this.sendCreated(res, result, 'Registration successful. Wallet initialized.');
        }
        catch (error) {
            next(error);
        }
    }
    async login(req, res, next) {
        try {
            const { email, password } = req.body;
            const result = await this.authSvc.login(email, password);
            this.sendSuccess(res, result, 'Login successful');
        }
        catch (error) {
            next(error);
        }
    }
    async googleAuth(req, res, next) {
        try {
            const result = await this.authSvc.loginWithGoogle(req.body);
            this.sendSuccess(res, result, 'Google authentication successful');
        }
        catch (error) {
            next(error);
        }
    }
    async refreshToken(req, res, next) {
        try {
            const { refreshToken } = req.body;
            const result = await this.authSvc.refreshToken(refreshToken);
            this.sendSuccess(res, result, 'Token refreshed successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getProfile(req, res, next) {
        try {
            const userId = req.user.userId;
            const result = await this.authSvc.getProfile(userId);
            this.sendSuccess(res, result, 'Profile retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async logout(req, res, next) {
        try {
            const userId = req.user.userId;
            const token = req.token || req.headers.authorization?.split(' ')[1];
            const refreshToken = req.body?.refreshToken;
            await this.authSvc.logout(userId, token, refreshToken);
            this.sendSuccess(res, null, 'Logged out successfully. Authentication token revoked.');
        }
        catch (error) {
            next(error);
        }
    }
    async sendOtp(req, res, next) {
        try {
            const result = await this.otpSvc.sendOtp(req.body);
            this.sendSuccess(res, result, 'Verification code dispatched successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async verifyOtp(req, res, next) {
        try {
            const result = await this.otpSvc.verifyOtp(req.body);
            this.sendSuccess(res, result, 'Verification code verified successfully');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.AuthController = AuthController;
exports.authController = new AuthController();
//# sourceMappingURL=auth.controller.js.map