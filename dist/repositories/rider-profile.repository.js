"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.riderProfileRepository = exports.RiderProfileRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const RiderProfile_1 = require("../models/RiderProfile");
class RiderProfileRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(RiderProfile_1.RiderProfile);
    }
    async findByUserId(userId) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        return this.findOne({ userId: userObjectId });
    }
    async updateLocation(userId, longitude, latitude) {
        return this.model
            .findOneAndUpdate({ userId: new mongoose_1.Types.ObjectId(userId) }, {
            $set: {
                currentLocation: {
                    type: 'Point',
                    coordinates: [longitude, latitude],
                },
            },
        }, { new: true, upsert: true })
            .exec();
    }
    async toggleAvailability(userId) {
        const profile = await this.findByUserId(userId);
        if (!profile)
            return null;
        profile.isAvailable = !profile.isAvailable;
        return profile.save();
    }
    async findAllWithUser() {
        return this.model
            .find()
            .populate('userId', 'name phone avatar isOnline isBlocked')
            .lean()
            .exec();
    }
    async clearActiveOrder(userId) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        return this.model
            .findOneAndUpdate({ userId: userObjectId }, { $set: { activeOrderId: null, isAvailable: true } }, { new: true })
            .exec();
    }
    async assignActiveOrder(userId, orderId) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        const orderObjectId = typeof orderId === 'string' ? new mongoose_1.Types.ObjectId(orderId) : orderId;
        return this.model
            .findOneAndUpdate({ userId: userObjectId }, { $set: { activeOrderId: orderObjectId, isAvailable: false } }, { new: true })
            .exec();
    }
    async updateRating(userId, rating, ratingCount) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        return this.model
            .findOneAndUpdate({ userId: userObjectId }, { $set: { rating, ratingCount } }, { new: true })
            .exec();
    }
}
exports.RiderProfileRepository = RiderProfileRepository;
exports.riderProfileRepository = new RiderProfileRepository();
//# sourceMappingURL=rider-profile.repository.js.map