import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { PromoService, promoService } from '../services/promo.service';
import { PromoDiscountType } from '../types';

export const createPromoSchema = z.object({
  code: z.string().min(3).max(20),
  discountType: z.enum(['FLAT', 'PERCENTAGE']),
  discountValue: z.number().positive(),
  maxDiscountAmount: z.number().positive().optional(),
  minimumOrderAmount: z.number().min(0).default(0),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()),
  usageLimit: z.number().int().positive().default(1000),
  userUsageLimit: z.number().int().positive().default(1),
  applicableRestaurants: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
});

export const validatePromoSchema = z.object({
  code: z.string().min(1, 'Promo code is required'),
  restaurantId: z.string().min(1, 'Restaurant ID is required'),
  itemsTotal: z.number().positive('Order items total must be positive'),
});

export class PromoController extends BaseController {
  constructor(private readonly promoSvc: PromoService = promoService) {
    super();
    this.createPromo = this.createPromo.bind(this);
    this.getAllPromos = this.getAllPromos.bind(this);
    this.getPromoById = this.getPromoById.bind(this);
    this.togglePromo = this.togglePromo.bind(this);
    this.deletePromo = this.deletePromo.bind(this);
    this.validatePromo = this.validatePromo.bind(this);
  }

  public async createPromo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const promo = await this.promoSvc.createPromo(adminId, req.body);
      this.sendCreated(res, promo, 'Promo code created successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getAllPromos(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const isActive = req.query.isActive !== undefined ? req.query.isActive === 'true' : undefined;

      const result = await this.promoSvc.getAllPromos(page, limit, isActive);
      this.sendPaginated(res, result, 'Promo codes retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getPromoById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const promo = await this.promoSvc.getPromoById(id);
      this.sendSuccess(res, promo, 'Promo code details retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async togglePromo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { isActive } = req.body;
      const promo = await this.promoSvc.togglePromo(id, !!isActive);
      this.sendSuccess(res, promo, `Promo code is now ${promo.isActive ? 'active' : 'inactive'}`);
    } catch (error) {
      next(error);
    }
  }

  public async deletePromo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      await this.promoSvc.deletePromo(id);
      this.sendSuccess(res, null, 'Promo code deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  public async validatePromo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const customerId = req.user!.userId;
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
    } catch (error) {
      next(error);
    }
  }
}

export const promoController = new PromoController();
