import mongoose, { Schema } from 'mongoose';
import { IPromoCode, PromoDiscountType } from '../types';

const PromoCodeSchema = new Schema<IPromoCode>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    discountType: { type: String, enum: Object.values(PromoDiscountType), required: true },
    discountValue: { type: Number, required: true, min: 0 },
    maxDiscountAmount: { type: Number, min: 0 },
    minimumOrderAmount: { type: Number, required: true, default: 0 },
    startDate: { type: Date, required: true, default: Date.now },
    endDate: { type: Date, required: true, index: true },
    usageLimit: { type: Number, required: true, default: 1000 },
    usedCount: { type: Number, required: true, default: 0 },
    userUsageLimit: { type: Number, required: true, default: 1 },
    applicableRestaurants: [{ type: Schema.Types.ObjectId, ref: 'Restaurant' }],
    isActive: { type: Boolean, required: true, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
  }
);

export const PromoCode = mongoose.model<IPromoCode>('PromoCode', PromoCodeSchema);
