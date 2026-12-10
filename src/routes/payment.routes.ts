import { Router } from 'express';
import {
  paymentController,
  opayInitializeSchema,
  flutterwaveInitializeSchema,
} from '../controllers/payment.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { walletLimiter } from '../middlewares/rate-limit.middleware';

const router = Router();

// ==========================================
// 1. OPay Wallet Top-Up Routes
// ==========================================
router.post(
  '/opay/initialize',
  authenticate,
  walletLimiter,
  validate(opayInitializeSchema),
  paymentController.initializeOpay
);
router.post('/opay/webhook', paymentController.handleOpayWebhook);
router.get('/opay/verify/:reference', authenticate, paymentController.verifyOpay);

// ==========================================
// 2. Flutterwave Primary Payment Routes (Cards & Instant Bank Transfer)
// ==========================================
router.post(
  '/flutterwave/initialize',
  authenticate,
  walletLimiter,
  validate(flutterwaveInitializeSchema),
  paymentController.initializeFlutterwave
);
router.post('/flutterwave/webhook', paymentController.handleFlutterwaveWebhook);
router.get('/flutterwave/verify/:txRef', authenticate, paymentController.verifyFlutterwave);

export default router;
