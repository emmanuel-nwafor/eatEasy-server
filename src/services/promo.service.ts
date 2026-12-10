import { Types } from 'mongoose';
import { PromoCodeRepository, promoCodeRepository } from '../repositories/promo-code.repository';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { ApiError } from '../utils/api-error';
import {
  IPromoCode,
  ICreatePromoInput,
  IValidatePromoInput,
  IValidatePromoResult,
  PromoDiscountType,
  IPaginatedResult,
} from '../types';

export interface IPromoService {
  createPromo(adminId: string, input: ICreatePromoInput): Promise<IPromoCode>;
  getAllPromos(page?: number, limit?: number, isActive?: boolean): Promise<IPaginatedResult<IPromoCode>>;
  getPromoById(id: string): Promise<IPromoCode>;
  togglePromo(promoId: string, isActive: boolean): Promise<IPromoCode>;
  deletePromo(promoId: string): Promise<void>;
  validatePromo(input: IValidatePromoInput): Promise<IValidatePromoResult>;
  recordPromoUsage(promoId: string): Promise<void>;
}

export class PromoService implements IPromoService {
  constructor(
    private readonly promoRepo: PromoCodeRepository = promoCodeRepository,
    private readonly orderRepo: OrderRepository = orderRepository
  ) {}

  public async createPromo(adminId: string, input: ICreatePromoInput): Promise<IPromoCode> {
    const code = input.code.toUpperCase().trim();
    const existing = await this.promoRepo.findByCode(code);
    if (existing) {
      throw ApiError.badRequest(`Promo code '${code}' already exists`);
    }

    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);

    if (endDate <= startDate) {
      throw ApiError.badRequest('End date must be after start date');
    }

    if (input.discountType === PromoDiscountType.PERCENTAGE && (input.discountValue <= 0 || input.discountValue > 100)) {
      throw ApiError.badRequest('Percentage discount must be between 1% and 100%');
    }

    const applicableRestaurants = input.applicableRestaurants
      ? input.applicableRestaurants.map((id) => new Types.ObjectId(id))
      : undefined;

    return this.promoRepo.create({
      code,
      discountType: input.discountType,
      discountValue: input.discountValue,
      maxDiscountAmount: input.maxDiscountAmount,
      minimumOrderAmount: input.minimumOrderAmount || 0,
      startDate,
      endDate,
      usageLimit: input.usageLimit || 1000,
      userUsageLimit: input.userUsageLimit || 1,
      applicableRestaurants,
      isActive: input.isActive ?? true,
      createdBy: new Types.ObjectId(adminId),
    } as any);
  }

  public async getAllPromos(
    page = 1,
    limit = 20,
    isActive?: boolean
  ): Promise<IPaginatedResult<IPromoCode>> {
    return this.promoRepo.findPaginatedPromos(page, limit, isActive);
  }

  public async getPromoById(id: string): Promise<IPromoCode> {
    const promo = await this.promoRepo.findById(id);
    if (!promo) {
      throw ApiError.notFound('Promo code not found');
    }
    return promo;
  }

  public async togglePromo(promoId: string, isActive: boolean): Promise<IPromoCode> {
    const promo = await this.promoRepo.updateById(promoId, { $set: { isActive } });
    if (!promo) {
      throw ApiError.notFound('Promo code not found');
    }
    return promo;
  }

  public async deletePromo(promoId: string): Promise<void> {
    const result = await this.promoRepo.deleteById(promoId);
    if (!result) {
      throw ApiError.notFound('Promo code not found');
    }
  }

  public async validatePromo(input: IValidatePromoInput): Promise<IValidatePromoResult> {
    const { code, customerId, restaurantId, itemsTotal } = input;
    const cleanCode = code.toUpperCase().trim();

    const promo = await this.promoRepo.findByCode(cleanCode);
    if (!promo || !promo.isActive) {
      return {
        isValid: false,
        discountAmount: 0,
        finalTotal: itemsTotal,
        message: 'Invalid or inactive promo code',
      };
    }

    const now = new Date();
    if (now < promo.startDate) {
      return {
        isValid: false,
        discountAmount: 0,
        finalTotal: itemsTotal,
        message: 'Promo code is not active yet',
      };
    }

    if (now > promo.endDate) {
      return {
        isValid: false,
        discountAmount: 0,
        finalTotal: itemsTotal,
        message: 'Promo code has expired',
      };
    }

    if (promo.usedCount >= promo.usageLimit) {
      return {
        isValid: false,
        discountAmount: 0,
        finalTotal: itemsTotal,
        message: 'Promo code usage limit has been reached',
      };
    }

    if (itemsTotal < promo.minimumOrderAmount) {
      const minNaira = (promo.minimumOrderAmount / 100).toFixed(2);
      return {
        isValid: false,
        discountAmount: 0,
        finalTotal: itemsTotal,
        message: `Minimum order amount of ₦${minNaira} required for this promo code`,
      };
    }

    if (promo.applicableRestaurants && promo.applicableRestaurants.length > 0) {
      const isApplicable = promo.applicableRestaurants.some(
        (id) => id.toString() === restaurantId.toString()
      );
      if (!isApplicable) {
        return {
          isValid: false,
          discountAmount: 0,
          finalTotal: itemsTotal,
          message: 'Promo code is not applicable to this restaurant',
        };
      }
    }

    // Check user usage limit
    const userPriorUsage = await this.orderRepo.count({
      customerId: new Types.ObjectId(customerId),
      promoCodeId: promo._id,
    } as any);

    if (userPriorUsage >= promo.userUsageLimit) {
      return {
        isValid: false,
        discountAmount: 0,
        finalTotal: itemsTotal,
        message: 'You have already used this promo code the maximum allowed times',
      };
    }

    // Calculate discount amount
    let discount = 0;
    if (promo.discountType === PromoDiscountType.FLAT) {
      discount = Math.min(itemsTotal, promo.discountValue);
    } else if (promo.discountType === PromoDiscountType.PERCENTAGE) {
      discount = Math.round((itemsTotal * promo.discountValue) / 100);
      if (promo.maxDiscountAmount && promo.maxDiscountAmount > 0) {
        discount = Math.min(discount, promo.maxDiscountAmount);
      }
    }

    const finalTotal = Math.max(0, itemsTotal - discount);

    return {
      isValid: true,
      promoId: promo._id.toString(),
      code: promo.code,
      discountAmount: discount,
      finalTotal,
      message: `Discount of ₦${(discount / 100).toFixed(2)} applied successfully!`,
    };
  }

  public async recordPromoUsage(promoId: string): Promise<void> {
    await this.promoRepo.incrementUsage(promoId);
  }
}

export const promoService = new PromoService();
