import { Types } from 'mongoose';
import { ReviewRepository, reviewRepository } from '../repositories/review.repository';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { RestaurantRepository, restaurantRepository } from '../repositories/restaurant.repository';
import { RiderProfileRepository, riderProfileRepository } from '../repositories/rider-profile.repository';
import { ApiError } from '../utils/api-error';
import {
  IReview,
  ICreateReviewInput,
  IReplyReviewInput,
  IPaginatedResult,
  OrderStatus,
} from '../types';

export interface IReviewService {
  createReview(customerId: string, input: ICreateReviewInput): Promise<IReview>;
  getRestaurantReviews(restaurantId: string, page?: number, limit?: number): Promise<IPaginatedResult<IReview>>;
  getRiderReviews(riderId: string, page?: number, limit?: number): Promise<IPaginatedResult<IReview>>;
  replyToReview(reviewId: string, ownerId: string, input: IReplyReviewInput): Promise<IReview>;
}

export class ReviewService implements IReviewService {
  constructor(
    private readonly reviewRepo: ReviewRepository = reviewRepository,
    private readonly orderRepo: OrderRepository = orderRepository,
    private readonly restaurantRepo: RestaurantRepository = restaurantRepository,
    private readonly riderRepo: RiderProfileRepository = riderProfileRepository
  ) {}

  public async createReview(customerId: string, input: ICreateReviewInput): Promise<IReview> {
    const { orderId, restaurantRating, restaurantReview, riderRating, riderReview } = input;

    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    if (order.customerId.toString() !== customerId) {
      throw ApiError.forbidden('You can only review orders placed by your account');
    }

    if (order.orderStatus !== OrderStatus.DELIVERED) {
      throw ApiError.badRequest('Reviews can only be submitted after an order has been successfully delivered');
    }

    const existingReview = await this.reviewRepo.findByOrderId(orderId);
    if (existingReview) {
      throw ApiError.badRequest('A review has already been submitted for this order');
    }

    if (restaurantRating < 1 || restaurantRating > 5) {
      throw ApiError.badRequest('Restaurant rating must be between 1 and 5 stars');
    }

    if (riderRating !== undefined && (riderRating < 1 || riderRating > 5)) {
      throw ApiError.badRequest('Rider rating must be between 1 and 5 stars');
    }

    const review = await this.reviewRepo.create({
      orderId: order._id as any,
      customerId: new Types.ObjectId(customerId),
      restaurantId: order.restaurantId,
      riderId: order.riderId,
      restaurantRating,
      restaurantReview,
      riderRating,
      riderReview,
    } as any);

    // 1. Recompute and persist Restaurant Rating & Count
    const restStats = await this.reviewRepo.getRestaurantRatingStats(order.restaurantId.toString());
    await this.restaurantRepo.updateRating(order.restaurantId.toString(), restStats.average, restStats.count);

    // 2. Recompute and persist Rider Rating & Count if rider rating was supplied
    if (order.riderId && riderRating !== undefined) {
      const riderStats = await this.reviewRepo.getRiderRatingStats(order.riderId.toString());
      await this.riderRepo.updateRating(order.riderId.toString(), riderStats.average, riderStats.count);
    }

    return review;
  }

  public async getRestaurantReviews(
    restaurantId: string,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IReview>> {
    return this.reviewRepo.findPaginatedReviews({ restaurantId }, page, limit);
  }

  public async getRiderReviews(
    riderId: string,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IReview>> {
    return this.reviewRepo.findPaginatedReviews({ riderId }, page, limit);
  }

  public async replyToReview(
    reviewId: string,
    ownerId: string,
    input: IReplyReviewInput
  ): Promise<IReview> {
    const review = await this.reviewRepo.findById(reviewId);
    if (!review) {
      throw ApiError.notFound('Review not found');
    }

    const restaurant = await this.restaurantRepo.findById(review.restaurantId.toString());
    if (!restaurant || restaurant.ownerId.toString() !== ownerId) {
      throw ApiError.forbidden('Only the restaurant owner can reply to this review');
    }

    review.vendorReply = input.reply.trim();
    review.vendorRepliedAt = new Date();
    await review.save();

    return review;
  }
}

export const reviewService = new ReviewService();
