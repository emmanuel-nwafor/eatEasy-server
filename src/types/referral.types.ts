import { Types, Document } from 'mongoose';

export enum ReferralStatus {
  PENDING = 'PENDING',       // Referee registered with code, waiting for qualifying milestone
  QUALIFIED = 'QUALIFIED',   // Referee completed milestone (e.g. first delivered order), awaiting threshold
  REWARDED = 'REWARDED',     // Referrer has been credited in wallet for this referral milestone
}

export interface IReferral extends Document {
  referrerId: Types.ObjectId;
  refereeId: Types.ObjectId;
  referralCode: string;
  status: ReferralStatus;
  rewardAmount: number; // in Kobo credited to referrer
  qualifyingOrderId?: Types.ObjectId;
  rewardedAt?: Date;
  qualifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IReferralProgramConfig {
  isActive: boolean;
  rewardAmount: number; // in Kobo, e.g. 10000 = ₦100.00
  threshold: number;    // e.g. 5 invites required to trigger payout
  milestoneTrigger: 'FIRST_ORDER' | 'REGISTRATION';
}

export interface IUserReferralItem {
  id: string;
  refereeName: string;
  status: ReferralStatus;
  createdAt: Date;
  qualifiedAt?: Date;
  rewardedAt?: Date;
}

export interface IUserReferralStats {
  referralCode: string;
  shareableLink: string;
  totalInvited: number;
  totalQualified: number;
  totalEarned: number; // in Kobo
  currentProgress: number; // e.g. 3
  threshold: number;       // e.g. 5
  rewardAmount: number;    // in Kobo (e.g. 10000 = ₦100)
  isProgramActive: boolean;
  recentReferrals: IUserReferralItem[];
}

export interface IAdminReferralMetrics {
  totalReferrals: number;
  totalQualified: number;
  totalRewardsDisbursed: number; // in Kobo
  activeReferrersCount: number;
  conversionRate: number; // percentage
  isProgramActive: boolean;
  threshold: number;
  rewardAmount: number; // in Kobo
}
