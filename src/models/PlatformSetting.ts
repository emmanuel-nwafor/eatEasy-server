import mongoose, { Schema } from 'mongoose';
import { IPlatformSettings } from '../types';

export interface IPlatformSettingDocument extends IPlatformSettings, mongoose.Document {}

const PlatformSettingSchema = new Schema<IPlatformSettingDocument>(
  {
    platformCommissionPercent: { type: Number, required: true, default: 15, min: 0, max: 100 },
    serviceFeePercent: { type: Number, required: true, default: 5, min: 0, max: 50 },
    minWithdrawalThreshold: { type: Number, required: true, default: 200000 }, // ₦2,000 in Kobo
    orderTimeoutMinutes: { type: Number, required: true, default: 10, min: 1, max: 60 },
    maintenanceMode: { type: Boolean, required: true, default: false },
    supportPhone: { type: String, default: '+234 800 EAT EASY' },
    supportEmail: { type: String, default: 'support@eateasy.ng' },
    referralProgram: {
      isActive: { type: Boolean, required: true, default: true },
      rewardAmount: { type: Number, required: true, default: 10000 }, // ₦100.00 in Kobo
      threshold: { type: Number, required: true, default: 5 }, // 5 invites
      milestoneTrigger: { type: String, enum: ['FIRST_ORDER', 'REGISTRATION'], default: 'FIRST_ORDER' },
    },
    updatedBy: { type: String },
  },
  {
    timestamps: true,
  }
);

export const PlatformSetting = mongoose.model<IPlatformSettingDocument>('PlatformSetting', PlatformSettingSchema);
