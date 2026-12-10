"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.promoService = exports.PromoService = void 0;
const mongoose_1 = require("mongoose");
const promo_code_repository_1 = require("../repositories/promo-code.repository");
const order_repository_1 = require("../repositories/order.repository");
const api_error_1 = require("../utils/api-error");
const types_1 = require("../types");
class PromoService {
    promoRepo;
    orderRepo;
    constructor(promoRepo = promo_code_repository_1.promoCodeRepository, orderRepo = order_repository_1.orderRepository) {
        this.promoRepo = promoRepo;
        this.orderRepo = orderRepo;
    }
    async createPromo(adminId, input) {
        const code = input.code.toUpperCase().trim();
        const existing = await this.promoRepo.findByCode(code);
        if (existing) {
            throw api_error_1.ApiError.badRequest(`Promo code '${code}' already exists`);
        }
        const startDate = new Date(input.startDate);
        const endDate = new Date(input.endDate);
        if (endDate <= startDate) {
            throw api_error_1.ApiError.badRequest('End date must be after start date');
        }
        if (input.discountType === types_1.PromoDiscountType.PERCENTAGE && (input.discountValue <= 0 || input.discountValue > 100)) {
            throw api_error_1.ApiError.badRequest('Percentage discount must be between 1% and 100%');
        }
        const applicableRestaurants = input.applicableRestaurants
            ? input.applicableRestaurants.map((id) => new mongoose_1.Types.ObjectId(id))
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
            createdBy: new mongoose_1.Types.ObjectId(adminId),
        });
    }
    async getAllPromos(page = 1, limit = 20, isActive) {
        return this.promoRepo.findPaginatedPromos(page, limit, isActive);
    }
    async getPromoById(id) {
        const promo = await this.promoRepo.findById(id);
        if (!promo) {
            throw api_error_1.ApiError.notFound('Promo code not found');
        }
        return promo;
    }
    async togglePromo(promoId, isActive) {
        const promo = await this.promoRepo.updateById(promoId, { $set: { isActive } });
        if (!promo) {
            throw api_error_1.ApiError.notFound('Promo code not found');
        }
        return promo;
    }
    async deletePromo(promoId) {
        const result = await this.promoRepo.deleteById(promoId);
        if (!result) {
            throw api_error_1.ApiError.notFound('Promo code not found');
        }
    }
    async validatePromo(input) {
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
            const isApplicable = promo.applicableRestaurants.some((id) => id.toString() === restaurantId.toString());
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
            customerId: new mongoose_1.Types.ObjectId(customerId),
            promoCodeId: promo._id,
        });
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
        if (promo.discountType === types_1.PromoDiscountType.FLAT) {
            discount = Math.min(itemsTotal, promo.discountValue);
        }
        else if (promo.discountType === types_1.PromoDiscountType.PERCENTAGE) {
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
    async recordPromoUsage(promoId) {
        await this.promoRepo.incrementUsage(promoId);
    }
}
exports.PromoService = PromoService;
exports.promoService = new PromoService();
//# sourceMappingURL=promo.service.js.map