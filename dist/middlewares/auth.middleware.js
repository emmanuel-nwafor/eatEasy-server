"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorize = exports.authenticate = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const redis_service_1 = require("../services/redis.service");
const api_error_1 = require("../utils/api-error");
const authenticate = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return next(api_error_1.ApiError.unauthorized('Authentication token is missing'));
    }
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jsonwebtoken_1.default.verify(token, env_1.config.jwt.secret);
        // 1. Real-time Token Revocation Check (Blacklisted upon logout)
        const isRevoked = await redis_service_1.redisService.isTokenBlacklisted(token);
        if (isRevoked) {
            return next(api_error_1.ApiError.unauthorized('Authentication session has been revoked. Please log in again.'));
        }
        // 2. Real-time Account Suspension Check
        const isSuspended = await redis_service_1.redisService.isUserBlockedInCache(decoded.userId);
        if (isSuspended) {
            return next(api_error_1.ApiError.forbidden('Your account has been suspended by administration.'));
        }
        req.user = decoded;
        req.token = token;
        next();
    }
    catch (err) {
        if (err.name === 'TokenExpiredError') {
            return next(api_error_1.ApiError.unauthorized('Authentication token has expired'));
        }
        return next(api_error_1.ApiError.unauthorized('Invalid authentication token'));
    }
};
exports.authenticate = authenticate;
const authorize = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(api_error_1.ApiError.unauthorized('Authentication required'));
        }
        if (!allowedRoles.includes(req.user.role)) {
            return next(api_error_1.ApiError.forbidden(`Access restricted to: ${allowedRoles.join(', ')}`));
        }
        next();
    };
};
exports.authorize = authorize;
//# sourceMappingURL=auth.middleware.js.map