"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reviewService = exports.ReviewService = void 0;
const mongoose_1 = require("mongoose");
const review_repository_1 = require("../repositories/review.repository");
const order_repository_1 = require("../repositories/order.repository");
const restaurant_repository_1 = require("../repositories/restaurant.repository");
const rider_profile_repository_1 = require("../repositories/rider-profile.repository");
const api_error_1 = require("../utils/api-error");
const types_1 = require("../types");
class ReviewService {
    reviewRepo;
    orderRepo;
    restaurantRepo;
    riderRepo;
    constructor(reviewRepo = review_repository_1.reviewRepository, orderRepo = order_repository_1.orderRepository, restaurantRepo = restaurant_repository_1.restaurantRepository, riderRepo = rider_profile_repository_1.riderProfileRepository) {
        this.reviewRepo = reviewRepo;
        this.orderRepo = orderRepo;
        this.restaurantRepo = restaurantRepo;
        this.riderRepo = riderRepo;
    }
    async createReview(customerId, input) {
        const { orderId, restaurantRating, restaurantReview, riderRating, riderReview } = input;
        const order = await this.orderRepo.findById(orderId);
        if (!order) {
            throw api_error_1.ApiError.notFound('Order not found');
        }
        if (order.customerId.toString() !== customerId) {
            throw api_error_1.ApiError.forbidden('You can only review orders placed by your account');
        }
        if (order.orderStatus !== types_1.OrderStatus.DELIVERED) {
            throw api_error_1.ApiError.badRequest('Reviews can only be submitted after an order has been successfully delivered');
        }
        const existingReview = await this.reviewRepo.findByOrderId(orderId);
        if (existingReview) {
            throw api_error_1.ApiError.badRequest('A review has already been submitted for this order');
        }
        if (restaurantRating < 1 || restaurantRating > 5) {
            throw api_error_1.ApiError.badRequest('Restaurant rating must be between 1 and 5 stars');
        }
        if (riderRating !== undefined && (riderRating < 1 || riderRating > 5)) {
            throw api_error_1.ApiError.badRequest('Rider rating must be between 1 and 5 stars');
        }
        const review = await this.reviewRepo.create({
            orderId: order._id,
            customerId: new mongoose_1.Types.ObjectId(customerId),
            restaurantId: order.restaurantId,
            riderId: order.riderId,
            restaurantRating,
            restaurantReview,
            riderRating,
            riderReview,
        });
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
    async getRestaurantReviews(restaurantId, page = 1, limit = 20) {
        return this.reviewRepo.findPaginatedReviews({ restaurantId }, page, limit);
    }
    async getRiderReviews(riderId, page = 1, limit = 20) {
        return this.reviewRepo.findPaginatedReviews({ riderId }, page, limit);
    }
    async replyToReview(reviewId, ownerId, input) {
        const review = await this.reviewRepo.findById(reviewId);
        if (!review) {
            throw api_error_1.ApiError.notFound('Review not found');
        }
        const restaurant = await this.restaurantRepo.findById(review.restaurantId.toString());
        if (!restaurant || restaurant.ownerId.toString() !== ownerId) {
            throw api_error_1.ApiError.forbidden('Only the restaurant owner can reply to this review');
        }
        review.vendorReply = input.reply.trim();
        review.vendorRepliedAt = new Date();
        await review.save();
        return review;
    }
}
exports.ReviewService = ReviewService;
exports.reviewService = new ReviewService();
//# sourceMappingURL=review.service.js.map