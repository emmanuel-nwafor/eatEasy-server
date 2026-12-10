import { Types } from 'mongoose';
import { ReferralRepository, referralRepository } from '../repositories/referral.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { PlatformSettingRepository, platformSettingRepository } from '../repositories/platform-setting.repository';
import { WalletService, walletService } from './wallet.service';
import { QueueManager, queueManager } from '../queues/queue.manager';
import {
  IReferral,
  ReferralStatus,
  IUserReferralStats,
  IAdminReferralMetrics,
  IPaginatedResult,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IReferralService {
  createReferralOnSignup(refereeUserId: string, referralCode?: string): Promise<IReferral | null>;
  checkAndProcessOrderReferral(refereeUserId: string, orderId: string): Promise<boolean>;
  getUserReferralStats(userId: string): Promise<IUserReferralStats>;
  getUserReferrals(userId: string, page?: number, limit?: number): Promise<IPaginatedResult<IReferral>>;
  getAdminReferralMetrics(): Promise<IAdminReferralMetrics>;
}

export class ReferralService implements IReferralService {
  constructor(
    private readonly referralRepo: ReferralRepository = referralRepository,
    private readonly userRepo: UserRepository = userRepository,
    private readonly settingsRepo: PlatformSettingRepository = platformSettingRepository,
    private readonly walletSvc: WalletService = walletService,
    private readonly queues: QueueManager = queueManager
  ) {}

  /**
   * Generates a unique 8-character alphanumeric referral code for a user
   */
  public generateReferralCode(userName?: string): string {
    const cleanPrefix = (userName || 'EE')
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'EAT';
    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${cleanPrefix}${randomHex}`;
  }

  /**
   * Registers a referral link when a new referee signs up with a referral code
   */
  public async createReferralOnSignup(
    refereeUserId: string,
    referralCode?: string
  ): Promise<IReferral | null> {
    if (!referralCode) return null;

    const cleanCode = referralCode.toUpperCase().trim();
    const referrer = await this.userRepo.findByReferralCode(cleanCode);

    // Reject self-referral or invalid code
    if (!referrer || referrer._id.toString() === refereeUserId) {
      return null;
    }

    // Check if referral program is active
    const settings = await this.settingsRepo.getSettings();
    if (!settings.referralProgram?.isActive) {
      return null;
    }

    // Ensure referee doesn't already have a referral attached
    const existing = await this.referralRepo.findByRefereeId(refereeUserId);
    if (existing) {
      return existing;
    }

    const referral = await this.referralRepo.create({
      referrerId: referrer._id as any,
      refereeId: new Types.ObjectId(refereeUserId),
      referralCode: cleanCode,
      status:
        settings.referralProgram.milestoneTrigger === 'REGISTRATION'
          ? ReferralStatus.QUALIFIED
          : ReferralStatus.PENDING,
      rewardAmount: 0,
      qualifiedAt:
        settings.referralProgram.milestoneTrigger === 'REGISTRATION' ? new Date() : undefined,
    } as any);

    // Link referee to referrer
    await this.userRepo.updateById(refereeUserId, {
      $set: { referredBy: referrer._id },
    });

    // If configured to reward on signup, trigger threshold evaluation immediately
    if (settings.referralProgram.milestoneTrigger === 'REGISTRATION') {
      await this.evaluateThresholdAndReward(referrer._id.toString());
    }

    return referral;
  }

  /**
   * Called upon order DELIVERED: Qualifies the referral and evaluates milestone payout
   */
  public async checkAndProcessOrderReferral(
    refereeUserId: string,
    orderId: string
  ): Promise<boolean> {
    const referral = await this.referralRepo.findByRefereeId(refereeUserId);
    if (!referral || referral.status !== ReferralStatus.PENDING) {
      return false;
    }

    const settings = await this.settingsRepo.getSettings();
    if (!settings.referralProgram?.isActive) {
      return false;
    }

    // Mark referral as QUALIFIED
    referral.status = ReferralStatus.QUALIFIED;
    referral.qualifyingOrderId = new Types.ObjectId(orderId);
    referral.qualifiedAt = new Date();
    await referral.save();

    // Check if referrer has now met the configured threshold
    await this.evaluateThresholdAndReward(referral.referrerId.toString());

    return true;
  }

  /**
   * Evaluates if referrer has reached the configured invite threshold (e.g. 5)
   * and disburses reward to wallet
   */
  private async evaluateThresholdAndReward(referrerId: string): Promise<void> {
    const settings = await this.settingsRepo.getSettings();
    const config = settings.referralProgram;
    if (!config?.isActive) return;

    const threshold = config.threshold || 5;
    const rewardAmount = config.rewardAmount || 10000; // in Kobo

    // Find all qualified referrals not yet rewarded
    const qualifiedReferrals = await this.referralRepo.findUnrewardedQualified(referrerId);

    if (qualifiedReferrals.length >= threshold) {
      // Take the batch of referrals meeting this threshold milestone
      const batchToReward = qualifiedReferrals.slice(0, threshold);
      const batchIds = batchToReward.map((r) => r._id as any);

      const rewardPerInvite = Math.round(rewardAmount / threshold);

      // Disburse funds directly into referrer's wallet
      const rewardNaira = (rewardAmount / 100).toFixed(2);
      await this.walletSvc.creditReferralReward(
        referrerId,
        rewardAmount,
        `Referral Milestone Reward: ₦${rewardNaira} credited for inviting ${threshold} friends`
      );

      // Update referral records to REWARDED
      await this.referralRepo.markAsRewarded(batchIds, rewardPerInvite);

      // Push notification
      await this.queues.enqueueNotification({
        userId: referrerId,
        title: 'Referral Milestone Unlocked! 🎁',
        body: `Congratulations! ${threshold} friends joined & ordered on Eat-Easy. ₦${rewardNaira} has been credited to your wallet!`,
        data: { type: 'REFERRAL_REWARD', rewardAmount },
      });
    }
  }

  /**
   * Retrieves referral statistics for a user's mobile/web app dashboard
   */
  public async getUserReferralStats(userId: string): Promise<IUserReferralStats> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    // Ensure user has a referral code
    let referralCode = user.referralCode;
    if (!referralCode) {
      referralCode = this.generateReferralCode(user.name);
      user.referralCode = referralCode;
      await user.save();
    }

    const settings = await this.settingsRepo.getSettings();
    const program = settings.referralProgram || {
      isActive: true,
      rewardAmount: 10000,
      threshold: 5,
      milestoneTrigger: 'FIRST_ORDER',
    };

    const [totalInvited, totalQualified, totalRewardedList, recentReferralsPaginated] =
      await Promise.all([
        this.referralRepo.countByReferrer(userId),
        this.referralRepo.countByReferrer(userId, ReferralStatus.QUALIFIED),
        this.referralRepo.find({ referrerId: new Types.ObjectId(userId), status: ReferralStatus.REWARDED }),
        this.referralRepo.findPaginatedReferrals(
          { referrerId: new Types.ObjectId(userId) },
          1,
          5
        ),
      ]);

    // Total earned in Kobo
    const totalEarned = totalRewardedList.reduce((sum, r) => sum + (r.rewardAmount || 0), 0);

    // Current unrewarded qualified count towards next threshold milestone
    const unrewardedQualified = await this.referralRepo.findUnrewardedQualified(userId);
    const currentProgress = unrewardedQualified.length % program.threshold;

    const recentReferrals = recentReferralsPaginated.data.map((r: any) => ({
      id: r._id.toString(),
      refereeName: r.refereeId?.name || 'Invited Friend',
      status: r.status,
      createdAt: r.createdAt,
      qualifiedAt: r.qualifiedAt,
      rewardedAt: r.rewardedAt,
    }));

    return {
      referralCode,
      shareableLink: `https://eateasy.ng/join?ref=${referralCode}`,
      totalInvited,
      totalQualified: totalQualified + totalRewardedList.length,
      totalEarned,
      currentProgress,
      threshold: program.threshold,
      rewardAmount: program.rewardAmount,
      isProgramActive: program.isActive,
      recentReferrals,
    };
  }

  public async getUserReferrals(
    userId: string,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IReferral>> {
    return this.referralRepo.findPaginatedReferrals(
      { referrerId: new Types.ObjectId(userId) },
      page,
      limit
    );
  }

  public async getAdminReferralMetrics(): Promise<IAdminReferralMetrics> {
    const [stats, settings] = await Promise.all([
      this.referralRepo.getAdminMetrics(),
      this.settingsRepo.getSettings(),
    ]);

    const program = settings.referralProgram || {
      isActive: true,
      threshold: 5,
      rewardAmount: 10000,
    };

    return {
      totalReferrals: stats.totalReferrals,
      totalQualified: stats.totalSuccessful,
      totalRewardsDisbursed: stats.totalRewardsDisbursed,
      activeReferrersCount: stats.activeReferrersCount,
      conversionRate: stats.conversionRate,
      isProgramActive: program.isActive,
      threshold: program.threshold,
      rewardAmount: program.rewardAmount,
    };
  }
}

export const referralService = new ReferralService();
