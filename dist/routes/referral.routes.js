"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const referral_controller_1 = require("../controllers/referral.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rbac_middleware_1 = require("../middlewares/rbac.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
// Customer Endpoints
router.get('/stats', auth_middleware_1.authenticate, referral_controller_1.referralController.getMyReferralStats);
router.get('/list', auth_middleware_1.authenticate, referral_controller_1.referralController.getMyReferralsList);
// Admin Program Metrics
router.get('/admin/metrics', auth_middleware_1.authenticate, (0, rbac_middleware_1.requirePermission)(types_1.SystemPermission.ANALYTICS_READ), referral_controller_1.referralController.getAdminReferralMetrics);
exports.default = router;
//# sourceMappingURL=referral.routes.js.map