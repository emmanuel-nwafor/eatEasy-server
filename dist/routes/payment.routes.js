"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const payment_controller_1 = require("../controllers/payment.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const rate_limit_middleware_1 = require("../middlewares/rate-limit.middleware");
const router = (0, express_1.Router)();
// ==========================================
// 1. OPay Wallet Top-Up Routes
// ==========================================
router.post('/opay/initialize', auth_middleware_1.authenticate, rate_limit_middleware_1.walletLimiter, (0, validate_middleware_1.validate)(payment_controller_1.opayInitializeSchema), payment_controller_1.paymentController.initializeOpay);
router.post('/opay/webhook', payment_controller_1.paymentController.handleOpayWebhook);
router.get('/opay/verify/:reference', auth_middleware_1.authenticate, payment_controller_1.paymentController.verifyOpay);
// ==========================================
// 2. Flutterwave Primary Payment Routes (Cards & Instant Bank Transfer)
// ==========================================
router.post('/flutterwave/initialize', auth_middleware_1.authenticate, rate_limit_middleware_1.walletLimiter, (0, validate_middleware_1.validate)(payment_controller_1.flutterwaveInitializeSchema), payment_controller_1.paymentController.initializeFlutterwave);
router.post('/flutterwave/webhook', payment_controller_1.paymentController.handleFlutterwaveWebhook);
router.get('/flutterwave/verify/:txRef', auth_middleware_1.authenticate, payment_controller_1.paymentController.verifyFlutterwave);
exports.default = router;
//# sourceMappingURL=payment.routes.js.map