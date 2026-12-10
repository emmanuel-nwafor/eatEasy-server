"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.referralService = exports.ReferralService = void 0;
const mongoose_1 = require("mongoose");
const referral_repository_1 = require("../repositories/referral.repository");
const user_repository_1 = require("../repositories/user.repository");
const platform_setting_repository_1 = require("../repositories/platform-setting.repository");
const wallet_service_1 = require("./wallet.service");
const queue_manager_1 = require("../queues/queue.manager");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class ReferralService {
    referralRepo;
    userRepo;
    settingsRepo;
    walletSvc;
    queues;
    constructor(referralRepo = referral_repository_1.referralRepository, userRepo = user_repository_1.userRepository, settingsRepo = platform_setting_repository_1.platformSettingRepository, walletSvc = wallet_service_1.walletService, queues = queue_manager_1.queueManager) {
        this.referralRepo = referralRepo;
        this.userRepo = userRepo;
        this.settingsRepo = settingsRepo;
        this.walletSvc = walletSvc;
        this.queues = queues;
    }
    /**
     * Generates a unique 8-character alphanumeric referral code for a user
     */
    generateReferralCode(userName) {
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
    async createReferralOnSignup(refereeUserId, referralCode) {
        if (!referralCode)
            return null;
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
            referrerId: referrer._id,
            refereeId: new mongoose_1.Types.ObjectId(refereeUserId),
            referralCode: cleanCode,
            status: settings.referralProgram.milestoneTrigger === 'REGISTRATION'
                ? types_1.ReferralStatus.QUALIFIED
                : types_1.ReferralStatus.PENDING,
            rewardAmount: 0,
            qualifiedAt: settings.referralProgram.milestoneTrigger === 'REGISTRATION' ? new Date() : undefined,
        });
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
    async checkAndProcessOrderReferral(refereeUserId, orderId) {
        const referral = await this.referralRepo.findByRefereeId(refereeUserId);
        if (!referral || referral.status !== types_1.ReferralStatus.PENDING) {
            return false;
        }
        const settings = await this.settingsRepo.getSettings();
        if (!settings.referralProgram?.isActive) {
            return false;
        }
        // Mark referral as QUALIFIED
        referral.status = types_1.ReferralStatus.QUALIFIED;
        referral.qualifyingOrderId = new mongoose_1.Types.ObjectId(orderId);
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
    async evaluateThresholdAndReward(referrerId) {
        const settings = await this.settingsRepo.getSettings();
        const config = settings.referralProgram;
        if (!config?.isActive)
            return;
        const threshold = config.threshold || 5;
        const rewardAmount = config.rewardAmount || 10000; // in Kobo
        // Find all qualified referrals not yet rewarded
        const qualifiedReferrals = await this.referralRepo.findUnrewardedQualified(referrerId);
        if (qualifiedReferrals.length >= threshold) {
            // Take the batch of referrals meeting this threshold milestone
            const batchToReward = qualifiedReferrals.slice(0, threshold);
            const batchIds = batchToReward.map((r) => r._id);
            const rewardPerInvite = Math.round(rewardAmount / threshold);
            // Disburse funds directly into referrer's wallet
            const rewardNaira = (rewardAmount / 100).toFixed(2);
            await this.walletSvc.creditReferralReward(referrerId, rewardAmount, `Referral Milestone Reward: ₦${rewardNaira} credited for inviting ${threshold} friends`);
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
    async getUserReferralStats(userId) {
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw api_error_1.ApiError.notFound('User not found');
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
        const [totalInvited, totalQualified, totalRewardedList, recentReferralsPaginated] = await Promise.all([
            this.referralRepo.countByReferrer(userId),
            this.referralRepo.countByReferrer(userId, types_1.ReferralStatus.QUALIFIED),
            this.referralRepo.find({ referrerId: new mongoose_1.Types.ObjectId(userId), status: types_1.ReferralStatus.REWARDED }),
            this.referralRepo.findPaginatedReferrals({ referrerId: new mongoose_1.Types.ObjectId(userId) }, 1, 5),
        ]);
        // Total earned in Kobo
        const totalEarned = totalRewardedList.reduce((sum, r) => sum + (r.rewardAmount || 0), 0);
        // Current unrewarded qualified count towards next threshold milestone
        const unrewardedQualified = await this.referralRepo.findUnrewardedQualified(userId);
        const currentProgress = unrewardedQualified.length % program.threshold;
        const recentReferrals = recentReferralsPaginated.data.map((r) => ({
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
    async getUserReferrals(userId, page = 1, limit = 20) {
        return this.referralRepo.findPaginatedReferrals({ referrerId: new mongoose_1.Types.ObjectId(userId) }, page, limit);
    }
    async getAdminReferralMetrics() {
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
exports.ReferralService = ReferralService;
exports.referralService = new ReferralService();
//# sourceMappingURL=referral.service.js.map