"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.promoController = exports.PromoController = exports.validatePromoSchema = exports.createPromoSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const promo_service_1 = require("../services/promo.service");
exports.createPromoSchema = zod_1.z.object({
    code: zod_1.z.string().min(3).max(20),
    discountType: zod_1.z.enum(['FLAT', 'PERCENTAGE']),
    discountValue: zod_1.z.number().positive(),
    maxDiscountAmount: zod_1.z.number().positive().optional(),
    minimumOrderAmount: zod_1.z.number().min(0).default(0),
    startDate: zod_1.z.string().or(zod_1.z.date()),
    endDate: zod_1.z.string().or(zod_1.z.date()),
    usageLimit: zod_1.z.number().int().positive().default(1000),
    userUsageLimit: zod_1.z.number().int().positive().default(1),
    applicableRestaurants: zod_1.z.array(zod_1.z.string()).optional(),
    isActive: zod_1.z.boolean().default(true),
});
exports.validatePromoSchema = zod_1.z.object({
    code: zod_1.z.string().min(1, 'Promo code is required'),
    restaurantId: zod_1.z.string().min(1, 'Restaurant ID is required'),
    itemsTotal: zod_1.z.number().positive('Order items total must be positive'),
});
class PromoController extends base_controller_1.BaseController {
    promoSvc;
    constructor(promoSvc = promo_service_1.promoService) {
        super();
        this.promoSvc = promoSvc;
        this.createPromo = this.createPromo.bind(this);
        this.getAllPromos = this.getAllPromos.bind(this);
        this.getPromoById = this.getPromoById.bind(this);
        this.togglePromo = this.togglePromo.bind(this);
        this.deletePromo = this.deletePromo.bind(this);
        this.validatePromo = this.validatePromo.bind(this);
    }
    async createPromo(req, res, next) {
        try {
            const adminId = req.user.userId;
            const promo = await this.promoSvc.createPromo(adminId, req.body);
            this.sendCreated(res, promo, 'Promo code created successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getAllPromos(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const isActive = req.query.isActive !== undefined ? req.query.isActive === 'true' : undefined;
            const result = await this.promoSvc.getAllPromos(page, limit, isActive);
            this.sendPaginated(res, result, 'Promo codes retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getPromoById(req, res, next) {
        try {
            const id = req.params.id;
            const promo = await this.promoSvc.getPromoById(id);
            this.sendSuccess(res, promo, 'Promo code details retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async togglePromo(req, res, next) {
        try {
            const id = req.params.id;
            const { isActive } = req.body;
            const promo = await this.promoSvc.togglePromo(id, !!isActive);
            this.sendSuccess(res, promo, `Promo code is now ${promo.isActive ? 'active' : 'inactive'}`);
        }
        catch (error) {
            next(error);
        }
    }
    async deletePromo(req, res, next) {
        try {
            const id = req.params.id;
            await this.promoSvc.deletePromo(id);
            this.sendSuccess(res, null, 'Promo code deleted successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async validatePromo(req, res, next) {
        try {
            const customerId = req.user.userId;
            const { code, restaurantId, itemsTotal } = req.body;
            const result = await this.promoSvc.validatePromo({
                code,
                customerId,
                restaurantId,
                itemsTotal,
            });
            if (!result.isValid) {
                this.sendBadRequest(res, result.message || 'Invalid promo code');
                return;
            }
            this.sendSuccess(res, result, result.message || 'Promo code applied successfully');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.PromoController = PromoController;
exports.promoController = new PromoController();
//# sourceMappingURL=promo.controller.js.map