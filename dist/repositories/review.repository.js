"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reviewRepository = exports.ReviewRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const Review_1 = require("../models/Review");
class ReviewRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Review_1.Review);
    }
    async findByOrderId(orderId) {
        return this.findOne({ orderId: new mongoose_1.Types.ObjectId(orderId.toString()) });
    }
    async findPaginatedReviews(filter, page = 1, limit = 20) {
        const query = {};
        if (filter.restaurantId) {
            query.restaurantId = new mongoose_1.Types.ObjectId(filter.restaurantId);
        }
        if (filter.riderId) {
            query.riderId = new mongoose_1.Types.ObjectId(filter.riderId);
        }
        const skip = (page - 1) * limit;
        const [reviews, total] = await Promise.all([
            this.model
                .find(query)
                .populate('customerId', 'name avatar')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.count(query),
        ]);
        return {
            data: reviews,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async getRestaurantRatingStats(restaurantId) {
        const result = await this.model.aggregate([
            { $match: { restaurantId: new mongoose_1.Types.ObjectId(restaurantId.toString()) } },
            {
                $group: {
                    _id: null,
                    avgRating: { $avg: '$restaurantRating' },
                    count: { $sum: 1 },
                },
            },
        ]);
        if (!result || result.length === 0) {
            return { average: 5.0, count: 0 };
        }
        return {
            average: Math.round(result[0].avgRating * 10) / 10,
            count: result[0].count,
        };
    }
    async getRiderRatingStats(riderId) {
        const result = await this.model.aggregate([
            { $match: { riderId: new mongoose_1.Types.ObjectId(riderId.toString()), riderRating: { $exists: true, $ne: null } } },
            {
                $group: {
                    _id: null,
                    avgRating: { $avg: '$riderRating' },
                    count: { $sum: 1 },
                },
            },
        ]);
        if (!result || result.length === 0) {
            return { average: 5.0, count: 0 };
        }
        return {
            average: Math.round(result[0].avgRating * 10) / 10,
            count: result[0].count,
        };
    }
}
exports.ReviewRepository = ReviewRepository;
exports.reviewRepository = new ReviewRepository();
//# sourceMappingURL=review.repository.js.map