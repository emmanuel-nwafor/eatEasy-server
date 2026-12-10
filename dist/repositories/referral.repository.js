"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.referralRepository = exports.ReferralRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const Referral_1 = require("../models/Referral");
const types_1 = require("../types");
class ReferralRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Referral_1.Referral);
    }
    async findByRefereeId(refereeId) {
        const id = typeof refereeId === 'string' ? new mongoose_1.Types.ObjectId(refereeId) : refereeId;
        return this.model.findOne({ refereeId: id }).exec();
    }
    async findByReferrerAndReferee(referrerId, refereeId) {
        const refId = typeof referrerId === 'string' ? new mongoose_1.Types.ObjectId(referrerId) : referrerId;
        const rfeId = typeof refereeId === 'string' ? new mongoose_1.Types.ObjectId(refereeId) : refereeId;
        return this.model.findOne({ referrerId: refId, refereeId: rfeId }).exec();
    }
    async findUnrewardedQualified(referrerId) {
        const id = typeof referrerId === 'string' ? new mongoose_1.Types.ObjectId(referrerId) : referrerId;
        return this.model
            .find({
            referrerId: id,
            status: types_1.ReferralStatus.QUALIFIED,
        })
            .sort({ qualifiedAt: 1 })
            .exec();
    }
    async countByReferrer(referrerId, status) {
        const id = typeof referrerId === 'string' ? new mongoose_1.Types.ObjectId(referrerId) : referrerId;
        const filter = { referrerId: id };
        if (status) {
            filter.status = status;
        }
        return this.model.countDocuments(filter).exec();
    }
    async markAsRewarded(referralIds, rewardAmount) {
        const objectIds = referralIds.map((id) => typeof id === 'string' ? new mongoose_1.Types.ObjectId(id) : id);
        await this.model.updateMany({ _id: { $in: objectIds } }, {
            $set: {
                status: types_1.ReferralStatus.REWARDED,
                rewardAmount,
                rewardedAt: new Date(),
            },
        }).exec();
    }
    async getAdminMetrics() {
        const [statusStats, rewardStats, distinctReferrers] = await Promise.all([
            this.model.aggregate([
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 },
                    },
                },
            ]),
            this.model.aggregate([
                { $match: { status: types_1.ReferralStatus.REWARDED } },
                {
                    $group: {
                        _id: null,
                        totalRewards: { $sum: '$rewardAmount' },
                    },
                },
            ]),
            this.model.distinct('referrerId'),
        ]);
        let total = 0;
        let pending = 0;
        let qualified = 0;
        let rewarded = 0;
        for (const stat of statusStats) {
            total += stat.count;
            if (stat._id === types_1.ReferralStatus.PENDING)
                pending = stat.count;
            if (stat._id === types_1.ReferralStatus.QUALIFIED)
                qualified = stat.count;
            if (stat._id === types_1.ReferralStatus.REWARDED)
                rewarded = stat.count;
        }
        const totalSuccessful = qualified + rewarded;
        const conversionRate = total > 0 ? Math.round((totalSuccessful / total) * 100) : 0;
        const totalRewardsDisbursed = rewardStats.length > 0 ? rewardStats[0].totalRewards : 0;
        return {
            totalReferrals: total,
            totalPending: pending,
            totalQualified: qualified,
            totalRewarded: rewarded,
            totalSuccessful,
            conversionRate,
            totalRewardsDisbursed,
            activeReferrersCount: distinctReferrers.length,
        };
    }
    async findPaginatedReferrals(filter, page = 1, limit = 20) {
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.model
                .find(filter)
                .populate('refereeId', 'name email avatar createdAt')
                .populate('referrerId', 'name email referralCode')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),
            this.model.countDocuments(filter).exec(),
        ]);
        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit) || 1,
            },
        };
    }
}
exports.ReferralRepository = ReferralRepository;
exports.referralRepository = new ReferralRepository();
//# sourceMappingURL=referral.repository.js.map