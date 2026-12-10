"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletLimiter = exports.otpRequestLimiter = exports.authLimiter = exports.apiLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const api_error_1 = require("../utils/api-error");
const defaultHandler = (message) => {
    return (req, res, next) => {
        next(api_error_1.ApiError.tooManyRequests(message));
    };
};
/**
 * General API Limiter: 120 requests per minute
 */
exports.apiLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: defaultHandler('Too many requests from this IP, please try again after a minute.'),
});
/**
 * Strict Auth Limiter: 5 attempts per 15 minutes
 * Protects login, registration, and OAuth endpoints against credential stuffing and brute force
 */
exports.authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: defaultHandler('Too many authentication attempts. Please try again after 15 minutes.'),
});
/**
 * OTP Request Limiter: Maximum 5 requests per 10 minutes
 * Enforces strict quota on SMS/Email verification codes to prevent abuse and toll fraud
 */
exports.otpRequestLimiter = (0, express_rate_limit_1.default)({
    windowMs: 10 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: defaultHandler('Too many OTP requests. Maximum 5 requests per 10 minutes allowed. Please try again later.'),
});
/**
 * Wallet Financial Transactions Limiter: 10 operations per minute
 * Prevents race-condition hammering on wallet ledgers
 */
exports.walletLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: defaultHandler('Too many wallet operations. Please wait a moment before trying again.'),
});
//# sourceMappingURL=rate-limit.middleware.js.map