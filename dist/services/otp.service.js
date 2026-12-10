"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.otpService = exports.OtpService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const redis_service_1 = require("./redis.service");
const user_repository_1 = require("../repositories/user.repository");
const api_error_1 = require("../utils/api-error");
class OtpService {
    redisSvc;
    userRepo;
    OTP_EXPIRY_SECONDS = 300; // 5 minutes
    MAX_REQUESTS_PER_WINDOW = 5; // 5 requests per 10 minutes
    RATE_WINDOW_SECONDS = 600; // 10 minutes
    MAX_VERIFY_ATTEMPTS = 5;
    constructor(redisSvc = redis_service_1.redisService, userRepo = user_repository_1.userRepository) {
        this.redisSvc = redisSvc;
        this.userRepo = userRepo;
    }
    async sendOtp(input) {
        const destination = input.destination.toLowerCase().trim();
        // 1. Sliding window rate limit: max 5 requests per 10 minutes per destination
        const rateLimitKey = `otp:rate:${destination}`;
        const requestCount = await this.redisSvc.incrementRateCounter(rateLimitKey, this.RATE_WINDOW_SECONDS);
        if (requestCount > this.MAX_REQUESTS_PER_WINDOW) {
            throw api_error_1.ApiError.tooManyRequests(`Too many OTP requests. Maximum ${this.MAX_REQUESTS_PER_WINDOW} requests per 10 minutes allowed. Please try again later.`);
        }
        // 2. Generate cryptographically strong 6-digit numeric OTP
        const code = crypto_1.default.randomInt(100000, 999999).toString();
        const otpDataKey = `otp:data:${destination}`;
        const record = {
            code,
            attempts: 0,
            maxAttempts: this.MAX_VERIFY_ATTEMPTS,
            purpose: input.purpose,
            createdAt: Date.now(),
            expiresAt: Date.now() + this.OTP_EXPIRY_SECONDS * 1000,
        };
        await this.redisSvc.setJson(otpDataKey, record, this.OTP_EXPIRY_SECONDS);
        // In non-production, log and return dev code for automated/sandbox testing
        const isDev = process.env.NODE_ENV !== 'production';
        if (isDev) {
            console.log(`[OTP DISPATCH] Destination: ${destination} | Purpose: ${input.purpose} | Code: ${code}`);
        }
        return {
            message: `OTP sent successfully to ${destination}`,
            destination,
            expiresInSeconds: this.OTP_EXPIRY_SECONDS,
            devCode: isDev ? code : undefined,
        };
    }
    async verifyOtp(input) {
        const destination = input.destination.toLowerCase().trim();
        const otpDataKey = `otp:data:${destination}`;
        const record = await this.redisSvc.getJson(otpDataKey);
        if (!record) {
            throw api_error_1.ApiError.badRequest('OTP code has expired or was never requested');
        }
        // 1. Check purpose match
        if (record.purpose !== input.purpose) {
            throw api_error_1.ApiError.badRequest(`OTP code was issued for ${record.purpose}, not ${input.purpose}`);
        }
        // 2. Increment and check verification attempt limit
        record.attempts += 1;
        if (record.attempts > record.maxAttempts) {
            // Invalidate code immediately upon exceeding max attempts to halt brute force
            await this.redisSvc.del(otpDataKey);
            throw api_error_1.ApiError.badRequest('Maximum verification attempts exceeded. This OTP has been invalidated. Please request a new code.');
        }
        // 3. Constant-time secure string comparison
        const expectedBuffer = Buffer.from(record.code);
        const providedBuffer = Buffer.from(input.code);
        let isMatch = false;
        if (expectedBuffer.length === providedBuffer.length) {
            isMatch = crypto_1.default.timingSafeEqual(expectedBuffer, providedBuffer);
        }
        if (!isMatch) {
            const remaining = record.maxAttempts - record.attempts;
            const ttlRemaining = Math.max(1, Math.floor((record.expiresAt - Date.now()) / 1000));
            await this.redisSvc.setJson(otpDataKey, record, ttlRemaining);
            throw api_error_1.ApiError.badRequest(`Invalid OTP code. ${remaining} attempt(s) remaining.`);
        }
        // 4. Invalidate single-use code immediately upon successful verification
        await this.redisSvc.del(otpDataKey);
        return {
            verified: true,
            message: 'OTP verified successfully',
            destination,
            purpose: input.purpose,
        };
    }
}
exports.OtpService = OtpService;
exports.otpService = new OtpService();
//# sourceMappingURL=otp.service.js.map