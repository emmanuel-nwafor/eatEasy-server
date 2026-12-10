import { Router } from 'express';
import {
  authController,
  registerSchema,
  loginSchema,
  googleAuthSchema,
  refreshTokenSchema,
  sendOtpSchema,
  verifyOtpSchema,
  setPinSchema,
  verifyPinSchema,
  updateProfileSchema,
  addAddressSchema,
} from '../controllers/auth.controller';
import { validate } from '../middlewares/validate.middleware';
import { authenticate } from '../middlewares/auth.middleware';
import { authLimiter, otpRequestLimiter } from '../middlewares/rate-limit.middleware';

const router = Router();

// Authentication endpoints guarded by strict rate limiting (max 5 per 15 min)
router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/google', authLimiter, validate(googleAuthSchema), authController.googleAuth);
router.post('/refresh', authLimiter, validate(refreshTokenSchema), authController.refreshToken);

// OTP Verification Flow (Strict rate limiting: max 5 requests per 10 min per destination)
router.post('/otp/send', otpRequestLimiter, validate(sendOtpSchema), authController.sendOtp);
router.post('/otp/verify', validate(verifyOtpSchema), authController.verifyOtp);

// Authenticated session management
router.get('/me', authenticate, authController.getProfile);
router.patch('/profile', authenticate, validate(updateProfileSchema), authController.updateProfile);
router.post('/logout', authenticate, authController.logout);

// Transaction PIN Management
router.post('/pin', authenticate, validate(setPinSchema), authController.setPin);
router.post('/pin/verify', authenticate, validate(verifyPinSchema), authController.verifyPin);

// Saved Delivery Addresses
router.post('/addresses', authenticate, validate(addAddressSchema), authController.addAddress);
router.delete('/addresses/:id', authenticate, authController.deleteAddress);

export default router;
