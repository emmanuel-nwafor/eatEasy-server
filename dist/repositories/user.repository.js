"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userRepository = exports.UserRepository = void 0;
const base_repository_1 = require("../core/base.repository");
const User_1 = require("../models/User");
class UserRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(User_1.User);
    }
    async findByEmail(email) {
        return this.findOne({ email: email.toLowerCase().trim() });
    }
    async findByEmailWithPassword(email) {
        return this.model.findOne({ email: email.toLowerCase().trim() }).select('+password').exec();
    }
    async findByGoogleId(googleId) {
        return this.findOne({ googleId });
    }
    async setOnlineStatus(userId, isOnline) {
        return this.updateById(userId, { $set: { isOnline } });
    }
    async updatePushToken(userId, pushToken) {
        return this.updateById(userId, { $set: { pushToken } });
    }
    async toggleBlockedStatus(userId, isBlocked) {
        return this.updateById(userId, { $set: { isBlocked } });
    }
    async findPaginatedUsers(filter, page = 1, limit = 20) {
        const skip = (page - 1) * limit;
        const [users, total] = await Promise.all([
            this.model
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.count(filter),
        ]);
        return {
            data: users,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async getUserCounts() {
        const counts = await this.model.aggregate([
            {
                $group: {
                    _id: '$role',
                    count: { $sum: 1 },
                },
            },
        ]);
        const result = {
            total: 0,
            customers: 0,
            restaurants: 0,
            riders: 0,
        };
        for (const item of counts) {
            result.total += item.count;
            if (item._id === 'CUSTOMER')
                result.customers = item.count;
            if (item._id === 'RESTAURANT')
                result.restaurants = item.count;
            if (item._id === 'RIDER')
                result.riders = item.count;
        }
        return result;
    }
    async findByReferralCode(code) {
        return this.findOne({ referralCode: code.toUpperCase().trim() });
    }
    async updateCustomRole(userId, customRoleId) {
        return this.updateById(userId, { $set: { customRoleId: customRoleId || null } });
    }
}
exports.UserRepository = UserRepository;
exports.userRepository = new UserRepository();
//# sourceMappingURL=user.repository.js.map