import { Router } from 'express';
import {
  promoController,
  createPromoSchema,
  validatePromoSchema,
} from '../controllers/promo.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

// Customer validate promo code before checkout
router.post(
  '/validate',
  authenticate,
  validate(validatePromoSchema),
  promoController.validatePromo
);

// Admin-only management endpoints
router.get('/', authenticate, authorize(UserRole.ADMIN), promoController.getAllPromos);
router.get('/:id', authenticate, authorize(UserRole.ADMIN), promoController.getPromoById);
router.post(
  '/',
  authenticate,
  authorize(UserRole.ADMIN),
  validate(createPromoSchema),
  promoController.createPromo
);
router.patch('/:id/toggle', authenticate, authorize(UserRole.ADMIN), promoController.togglePromo);
router.delete('/:id', authenticate, authorize(UserRole.ADMIN), promoController.deletePromo);

export default router;
