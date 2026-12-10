import { Router } from 'express';
import { referralController } from '../controllers/referral.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { requirePermission } from '../middlewares/rbac.middleware';
import { SystemPermission } from '../types';

const router = Router();

// Customer Endpoints
router.get('/stats', authenticate, referralController.getMyReferralStats);
router.get('/list', authenticate, referralController.getMyReferralsList);

// Admin Program Metrics
router.get(
  '/admin/metrics',
  authenticate,
  requirePermission(SystemPermission.ANALYTICS_READ),
  referralController.getAdminReferralMetrics
);

export default router;
