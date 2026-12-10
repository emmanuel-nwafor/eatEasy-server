"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const wallet_controller_1 = require("../controllers/wallet.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const rate_limit_middleware_1 = require("../middlewares/rate-limit.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
router.get('/balance', wallet_controller_1.walletController.getBalance);
router.post('/topup', (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN), rate_limit_middleware_1.walletLimiter, (0, validate_middleware_1.validate)(wallet_controller_1.topUpSchema), wallet_controller_1.walletController.topUp);
router.post('/withdraw', rate_limit_middleware_1.walletLimiter, (0, validate_middleware_1.validate)(wallet_controller_1.withdrawSchema), wallet_controller_1.walletController.withdraw);
router.get('/transactions', wallet_controller_1.walletController.getTransactions);
exports.default = router;
//# sourceMappingURL=wallet.routes.js.map