"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.restaurantRepository = exports.RestaurantRepository = void 0;
const base_repository_1 = require("../core/base.repository");
const Restaurant_1 = require("../models/Restaurant");
const security_util_1 = require("../utils/security.util");
class RestaurantRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Restaurant_1.Restaurant);
    }
    async findByOwnerId(ownerId) {
        return this.findOne({ ownerId });
    }
    async searchRestaurants(filter) {
        const page = filter.page || 1;
        const limit = filter.limit || 20;
        const skip = (page - 1) * limit;
        const query = {};
        if (filter.search) {
            query.name = { $regex: (0, security_util_1.escapeRegex)(filter.search), $options: 'i' };
        }
        if (filter.cuisine) {
            query.cuisines = { $in: [filter.cuisine] };
        }
        if (typeof filter.isOpen === 'boolean') {
            query.isOpen = filter.isOpen;
        }
        const [restaurants, total] = await Promise.all([
            this.model.find(query).sort({ isFeatured: -1, rating: -1 }).skip(skip).limit(limit).lean().exec(),
            this.count(query),
        ]);
        return {
            data: restaurants,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async toggleOpenStatus(restaurantId) {
        const restaurant = await this.findById(restaurantId);
        if (!restaurant)
            return null;
        restaurant.isOpen = !restaurant.isOpen;
        return restaurant.save();
    }
    async toggleFeatured(restaurantId) {
        const restaurant = await this.findById(restaurantId);
        if (!restaurant)
            return null;
        restaurant.isFeatured = !restaurant.isFeatured;
        return restaurant.save();
    }
    async findPaginatedWithOwners(page = 1, limit = 20, search) {
        const skip = (page - 1) * limit;
        const query = {};
        if (search) {
            query.name = { $regex: (0, security_util_1.escapeRegex)(search), $options: 'i' };
        }
        const [restaurants, total] = await Promise.all([
            this.model
                .find(query)
                .populate('ownerId', 'name email phone avatar')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.count(query),
        ]);
        return {
            data: restaurants,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async updateRating(restaurantId, rating, ratingCount) {
        return this.model.findByIdAndUpdate(restaurantId, { $set: { rating, ratingCount } }, { new: true }).exec();
    }
}
exports.RestaurantRepository = RestaurantRepository;
exports.restaurantRepository = new RestaurantRepository();
//# sourceMappingURL=restaurant.repository.js.map