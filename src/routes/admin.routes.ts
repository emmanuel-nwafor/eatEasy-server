import { Router } from 'express';
import {
  adminController,
  toggleBlockSchema,
  forceCancelOrderSchema,
  reassignRiderSchema,
  manualWalletAdjustmentSchema,
  reviewVerificationSchema,
  riderPayoutConfigSchema,
  triggerRiderPayoutSchema,
  updatePlatformSettingsSchema,
} from '../controllers/admin.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

// All routes under /api/admin require authentication and ADMIN role
router.use(authenticate, authorize(UserRole.ADMIN));

// Analytics & Dashboard Metrics
router.get('/metrics', adminController.getDashboardMetrics);
router.get('/analytics/revenue', adminController.getRevenueAnalytics);
router.get('/analytics/vendors', adminController.getVendorPerformance);
router.get('/analytics/riders', adminController.getRiderPerformance);

// System Audit Logs
router.get('/audit-logs', adminController.getAuditLogs);

// Platform Global Settings
router.get('/settings', adminController.getPlatformSettings);
router.patch('/settings', validate(updatePlatformSettingsSchema), adminController.updatePlatformSettings);

// User Management
router.get('/users', adminController.getUsers);
router.get('/users/:id', adminController.getUserById);
router.patch('/users/:id/block', validate(toggleBlockSchema), adminController.toggleUserBlock);

// Order Oversight & Dispute Management
router.get('/orders', adminController.getOrders);
router.get('/orders/:id', adminController.getOrderById);
router.post('/orders/:id/cancel', validate(forceCancelOrderSchema), adminController.forceCancelOrder);
router.post('/orders/:id/reassign-rider', validate(reassignRiderSchema), adminController.reassignRider);

// Restaurant & Partner Operations
router.get('/restaurants', adminController.getRestaurants);
router.patch('/restaurants/:id/featured', adminController.toggleRestaurantFeatured);

// Live Rider Fleet Tracking
router.get('/riders/live-locations', adminController.getRidersLiveLocations);

// Wallet Financial Corrections & Ledger Adjustments
router.post('/wallet/adjust', validate(manualWalletAdjustmentSchema), adminController.adjustUserWallet);

// Rider Weekend Payout Configurations & Triggers
router.get('/payouts/config', adminController.getRiderPayoutConfig);
router.patch('/payouts/config', validate(riderPayoutConfigSchema), adminController.updateRiderPayoutConfig);
router.post('/payouts/process-riders', validate(triggerRiderPayoutSchema), adminController.triggerRiderPayouts);

// Partner KYC Document Approvals
router.get('/verifications', adminController.getVerifications);
router.post('/verifications/review', validate(reviewVerificationSchema), adminController.reviewVerification);

export default router;
