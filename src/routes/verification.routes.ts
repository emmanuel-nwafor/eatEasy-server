import { Router } from 'express';
import {
  verificationController,
  submitDocumentSchema,
  reviewPartnerSchema,
} from '../controllers/verification.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

// Public webhook for MetaMap callbacks
router.post('/webhook/metamap', verificationController.handleMetaMapWebhook);

// Protected routes
router.use(authenticate);

// Partner endpoints (Vendors & Riders)
router.post(
  '/document',
  authorize(UserRole.RESTAURANT, UserRole.RIDER),
  validate(submitDocumentSchema),
  verificationController.uploadDocument
);

router.get(
  '/status',
  authorize(UserRole.RESTAURANT, UserRole.RIDER, UserRole.ADMIN),
  verificationController.getStatus
);

// Admin review endpoints
router.get(
  '/pending',
  authorize(UserRole.ADMIN),
  verificationController.getPending
);

router.patch(
  '/:id/review',
  authorize(UserRole.ADMIN),
  validate(reviewPartnerSchema),
  verificationController.reviewPartner
);

export default router;
