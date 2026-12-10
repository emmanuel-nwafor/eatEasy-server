"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reviewController = exports.ReviewController = exports.replyReviewSchema = exports.createReviewSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const review_service_1 = require("../services/review.service");
exports.createReviewSchema = zod_1.z.object({
    orderId: zod_1.z.string().min(1, 'Order ID is required'),
    restaurantRating: zod_1.z.number().int().min(1).max(5),
    restaurantReview: zod_1.z.string().max(1000).optional(),
    riderRating: zod_1.z.number().int().min(1).max(5).optional(),
    riderReview: zod_1.z.string().max(1000).optional(),
});
exports.replyReviewSchema = zod_1.z.object({
    reply: zod_1.z.string().min(1, 'Reply message cannot be empty').max(1000),
});
class ReviewController extends base_controller_1.BaseController {
    reviewSvc;
    constructor(reviewSvc = review_service_1.reviewService) {
        super();
        this.reviewSvc = reviewSvc;
        this.createReview = this.createReview.bind(this);
        this.getRestaurantReviews = this.getRestaurantReviews.bind(this);
        this.getRiderReviews = this.getRiderReviews.bind(this);
        this.replyToReview = this.replyToReview.bind(this);
    }
    async createReview(req, res, next) {
        try {
            const customerId = req.user.userId;
            const review = await this.reviewSvc.createReview(customerId, req.body);
            this.sendCreated(res, review, 'Review submitted successfully. Thank you for your feedback!');
        }
        catch (error) {
            next(error);
        }
    }
    async getRestaurantReviews(req, res, next) {
        try {
            const restaurantId = req.params.restaurantId;
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const result = await this.reviewSvc.getRestaurantReviews(restaurantId, page, limit);
            this.sendPaginated(res, result, 'Restaurant reviews retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getRiderReviews(req, res, next) {
        try {
            const riderId = req.params.riderId;
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const result = await this.reviewSvc.getRiderReviews(riderId, page, limit);
            this.sendPaginated(res, result, 'Rider reviews retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async replyToReview(req, res, next) {
        try {
            const reviewId = req.params.id;
            const ownerId = req.user.userId;
            const updated = await this.reviewSvc.replyToReview(reviewId, ownerId, req.body);
            this.sendSuccess(res, updated, 'Vendor reply posted successfully');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.ReviewController = ReviewController;
exports.reviewController = new ReviewController();
//# sourceMappingURL=review.controller.js.map