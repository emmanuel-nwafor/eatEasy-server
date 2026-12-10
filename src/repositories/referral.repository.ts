import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { Referral } from '../models/Referral';
import { IReferral, ReferralStatus, IPaginatedResult } from '../types';

export class ReferralRepository extends BaseRepository<IReferral> {
  constructor() {
    super(Referral);
  }

  async findByRefereeId(refereeId: string | Types.ObjectId): Promise<IReferral | null> {
    const id = typeof refereeId === 'string' ? new Types.ObjectId(refereeId) : refereeId;
    return this.model.findOne({ refereeId: id }).exec();
  }

  async findByReferrerAndReferee(
    referrerId: string | Types.ObjectId,
    refereeId: string | Types.ObjectId
  ): Promise<IReferral | null> {
    const refId = typeof referrerId === 'string' ? new Types.ObjectId(referrerId) : referrerId;
    const rfeId = typeof refereeId === 'string' ? new Types.ObjectId(refereeId) : refereeId;
    return this.model.findOne({ referrerId: refId, refereeId: rfeId }).exec();
  }

  async findUnrewardedQualified(referrerId: string | Types.ObjectId): Promise<IReferral[]> {
    const id = typeof referrerId === 'string' ? new Types.ObjectId(referrerId) : referrerId;
    return this.model
      .find({
        referrerId: id,
        status: ReferralStatus.QUALIFIED,
      })
      .sort({ qualifiedAt: 1 })
      .exec();
  }

  async countByReferrer(
    referrerId: string | Types.ObjectId,
    status?: ReferralStatus
  ): Promise<number> {
    const id = typeof referrerId === 'string' ? new Types.ObjectId(referrerId) : referrerId;
    const filter: any = { referrerId: id };
    if (status) {
      filter.status = status;
    }
    return this.model.countDocuments(filter).exec();
  }

  async markAsRewarded(
    referralIds: (string | Types.ObjectId)[],
    rewardAmount: number
  ): Promise<void> {
    const objectIds = referralIds.map((id) =>
      typeof id === 'string' ? new Types.ObjectId(id) : id
    );
    await this.model.updateMany(
      { _id: { $in: objectIds } },
      {
        $set: {
          status: ReferralStatus.REWARDED,
          rewardAmount,
          rewardedAt: new Date(),
        },
      }
    ).exec();
  }

  async getAdminMetrics(): Promise<any> {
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
        { $match: { status: ReferralStatus.REWARDED } },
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
      if (stat._id === ReferralStatus.PENDING) pending = stat.count;
      if (stat._id === ReferralStatus.QUALIFIED) qualified = stat.count;
      if (stat._id === ReferralStatus.REWARDED) rewarded = stat.count;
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

  async findPaginatedReferrals(
    filter: any,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IReferral>> {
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

export const referralRepository = new ReferralRepository();
