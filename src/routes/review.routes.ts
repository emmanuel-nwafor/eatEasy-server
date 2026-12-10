import { Router } from 'express';
import {
  reviewController,
  createReviewSchema,
  replyReviewSchema,
} from '../controllers/review.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { UserRole } from '../types';

const router = Router();

// Public: View reviews for a restaurant
router.get('/restaurant/:restaurantId', reviewController.getRestaurantReviews);

// Authenticated: Submit a review for an order
router.post(
  '/',
  authenticate,
  authorize(UserRole.CUSTOMER, UserRole.ADMIN),
  validate(createReviewSchema),
  reviewController.createReview
);

// Authenticated: View reviews for a rider
router.get(
  '/rider/:riderId',
  authenticate,
  authorize(UserRole.RIDER, UserRole.ADMIN),
  reviewController.getRiderReviews
);

// Vendor: Reply to customer review
router.post(
  '/:id/reply',
  authenticate,
  authorize(UserRole.RESTAURANT, UserRole.ADMIN),
  validate(replyReviewSchema),
  reviewController.replyToReview
);

export default router;
