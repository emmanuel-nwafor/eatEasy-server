import mongoose, { Schema } from 'mongoose';
import { IReferral, ReferralStatus } from '../types';

const ReferralSchema = new Schema<IReferral>(
  {
    referrerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    refereeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    referralCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(ReferralStatus),
      default: ReferralStatus.PENDING,
      index: true,
    },
    rewardAmount: {
      type: Number,
      default: 0,
    },
    qualifyingOrderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
    },
    rewardedAt: {
      type: Date,
    },
    qualifiedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

ReferralSchema.index({ referrerId: 1, status: 1 });

export const Referral = mongoose.model<IReferral>('Referral', ReferralSchema);
