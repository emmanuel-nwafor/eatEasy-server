"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const admin_controller_1 = require("../controllers/admin.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const validate_middleware_1 = require("../middlewares/validate.middleware");
const types_1 = require("../types");
const router = (0, express_1.Router)();
// All routes under /api/admin require authentication and ADMIN role
router.use(auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)(types_1.UserRole.ADMIN));
// Analytics & Dashboard Metrics
router.get('/metrics', admin_controller_1.adminController.getDashboardMetrics);
router.get('/analytics/revenue', admin_controller_1.adminController.getRevenueAnalytics);
router.get('/analytics/vendors', admin_controller_1.adminController.getVendorPerformance);
router.get('/analytics/riders', admin_controller_1.adminController.getRiderPerformance);
// System Audit Logs
router.get('/audit-logs', admin_controller_1.adminController.getAuditLogs);
// Platform Global Settings
router.get('/settings', admin_controller_1.adminController.getPlatformSettings);
router.patch('/settings', (0, validate_middleware_1.validate)(admin_controller_1.updatePlatformSettingsSchema), admin_controller_1.adminController.updatePlatformSettings);
// User Management
router.get('/users', admin_controller_1.adminController.getUsers);
router.get('/users/:id', admin_controller_1.adminController.getUserById);
router.patch('/users/:id/block', (0, validate_middleware_1.validate)(admin_controller_1.toggleBlockSchema), admin_controller_1.adminController.toggleUserBlock);
// Order Oversight & Dispute Management
router.get('/orders', admin_controller_1.adminController.getOrders);
router.get('/orders/:id', admin_controller_1.adminController.getOrderById);
router.post('/orders/:id/cancel', (0, validate_middleware_1.validate)(admin_controller_1.forceCancelOrderSchema), admin_controller_1.adminController.forceCancelOrder);
router.post('/orders/:id/reassign-rider', (0, validate_middleware_1.validate)(admin_controller_1.reassignRiderSchema), admin_controller_1.adminController.reassignRider);
// Restaurant & Partner Operations
router.get('/restaurants', admin_controller_1.adminController.getRestaurants);
router.patch('/restaurants/:id/featured', admin_controller_1.adminController.toggleRestaurantFeatured);
// Live Rider Fleet Tracking
router.get('/riders/live-locations', admin_controller_1.adminController.getRidersLiveLocations);
// Wallet Financial Corrections & Ledger Adjustments
router.post('/wallet/adjust', (0, validate_middleware_1.validate)(admin_controller_1.manualWalletAdjustmentSchema), admin_controller_1.adminController.adjustUserWallet);
// Rider Weekend Payout Configurations & Triggers
router.get('/payouts/config', admin_controller_1.adminController.getRiderPayoutConfig);
router.patch('/payouts/config', (0, validate_middleware_1.validate)(admin_controller_1.riderPayoutConfigSchema), admin_controller_1.adminController.updateRiderPayoutConfig);
router.post('/payouts/process-riders', (0, validate_middleware_1.validate)(admin_controller_1.triggerRiderPayoutSchema), admin_controller_1.adminController.triggerRiderPayouts);
// Partner KYC Document Approvals
router.get('/verifications', admin_controller_1.adminController.getVerifications);
router.post('/verifications/review', (0, validate_middleware_1.validate)(admin_controller_1.reviewVerificationSchema), admin_controller_1.adminController.reviewVerification);
exports.default = router;
//# sourceMappingURL=admin.routes.js.map