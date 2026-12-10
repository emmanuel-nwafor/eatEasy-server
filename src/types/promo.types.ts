import { Types, Document } from 'mongoose';

export enum PromoDiscountType {
  FLAT = 'FLAT',
  PERCENTAGE = 'PERCENTAGE',
}

export interface IPromoCode extends Document {
  code: string;
  discountType: PromoDiscountType;
  discountValue: number; // in Kobo for FLAT, or percentage number (e.g. 15 for 15%)
  maxDiscountAmount?: number; // max cap in Kobo for percentage discounts
  minimumOrderAmount: number; // in Kobo
  startDate: Date;
  endDate: Date;
  usageLimit: number; // Total platform-wide allowable redemptions
  usedCount: number;
  userUsageLimit: number; // Per-customer redemption limit (default 1)
  applicableRestaurants?: Types.ObjectId[];
  isActive: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreatePromoInput {
  code: string;
  discountType: PromoDiscountType;
  discountValue: number;
  maxDiscountAmount?: number;
  minimumOrderAmount: number;
  startDate: string | Date;
  endDate: string | Date;
  usageLimit?: number;
  userUsageLimit?: number;
  applicableRestaurants?: string[];
  isActive?: boolean;
}

export interface IValidatePromoInput {
  code: string;
  customerId: string;
  restaurantId: string;
  itemsTotal: number; // in Kobo
}

export interface IValidatePromoResult {
  isValid: boolean;
  promoId?: string;
  code?: string;
  discountAmount: number; // in Kobo
  finalTotal: number;
  message?: string;
}
