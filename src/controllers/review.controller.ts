import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { ReviewService, reviewService } from '../services/review.service';

export const createReviewSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  restaurantRating: z.number().int().min(1).max(5),
  restaurantReview: z.string().max(1000).optional(),
  riderRating: z.number().int().min(1).max(5).optional(),
  riderReview: z.string().max(1000).optional(),
});

export const replyReviewSchema = z.object({
  reply: z.string().min(1, 'Reply message cannot be empty').max(1000),
});

export class ReviewController extends BaseController {
  constructor(private readonly reviewSvc: ReviewService = reviewService) {
    super();
    this.createReview = this.createReview.bind(this);
    this.getRestaurantReviews = this.getRestaurantReviews.bind(this);
    this.getRiderReviews = this.getRiderReviews.bind(this);
    this.replyToReview = this.replyToReview.bind(this);
  }

  public async createReview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const customerId = req.user!.userId;
      const review = await this.reviewSvc.createReview(customerId, req.body);
      this.sendCreated(res, review, 'Review submitted successfully. Thank you for your feedback!');
    } catch (error) {
      next(error);
    }
  }

  public async getRestaurantReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const restaurantId = req.params.restaurantId as string;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const result = await this.reviewSvc.getRestaurantReviews(restaurantId, page, limit);
      this.sendPaginated(res, result, 'Restaurant reviews retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getRiderReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const riderId = req.params.riderId as string;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const result = await this.reviewSvc.getRiderReviews(riderId, page, limit);
      this.sendPaginated(res, result, 'Rider reviews retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async replyToReview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reviewId = req.params.id as string;
      const ownerId = req.user!.userId;
      const updated = await this.reviewSvc.replyToReview(reviewId, ownerId, req.body);
      this.sendSuccess(res, updated, 'Vendor reply posted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const reviewController = new ReviewController();
