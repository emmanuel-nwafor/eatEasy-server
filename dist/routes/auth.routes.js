"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("../controllers/auth.controller");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rate_limit_middleware_1 = require("../middlewares/rate-limit.middleware");
const router = (0, express_1.Router)();
// Authentication endpoints guarded by strict rate limiting (max 5 per 15 min)
router.post('/register', rate_limit_middleware_1.authLimiter, (0, validate_middleware_1.validate)(auth_controller_1.registerSchema), auth_controller_1.authController.register);
router.post('/login', rate_limit_middleware_1.authLimiter, (0, validate_middleware_1.validate)(auth_controller_1.loginSchema), auth_controller_1.authController.login);
router.post('/google', rate_limit_middleware_1.authLimiter, (0, validate_middleware_1.validate)(auth_controller_1.googleAuthSchema), auth_controller_1.authController.googleAuth);
router.post('/refresh', rate_limit_middleware_1.authLimiter, (0, validate_middleware_1.validate)(auth_controller_1.refreshTokenSchema), auth_controller_1.authController.refreshToken);
// OTP Verification Flow (Strict rate limiting: max 5 requests per 10 min per destination)
router.post('/otp/send', rate_limit_middleware_1.otpRequestLimiter, (0, validate_middleware_1.validate)(auth_controller_1.sendOtpSchema), auth_controller_1.authController.sendOtp);
router.post('/otp/verify', (0, validate_middleware_1.validate)(auth_controller_1.verifyOtpSchema), auth_controller_1.authController.verifyOtp);
// Authenticated session management
router.get('/me', auth_middleware_1.authenticate, auth_controller_1.authController.getProfile);
router.post('/logout', auth_middleware_1.authenticate, auth_controller_1.authController.logout);
exports.default = router;
//# sourceMappingURL=auth.routes.js.map