import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { VendorService, vendorService } from '../services/vendor.service';
import { OrderStatus } from '../types';

export const updateVendorStoreSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional(),
  logo: z.string().optional(),
  banner: z.string().optional(),
  cuisines: z.array(z.string()).optional(),
  address: z
    .object({
      street: z.string(),
      city: z.string(),
      state: z.string(),
      postalCode: z.string().optional(),
    })
    .partial()
    .optional(),
  openingHours: z.object({ open: z.string(), close: z.string() }).optional(),
  estimatedDeliveryTimeMin: z.number().optional(),
  deliveryFee: z.number().optional(),
  minimumOrder: z.number().optional(),
});

const portionSizeSchema = z.object({
  name: z.string().min(1),
  price: z.number().nonnegative(),
  servesDescription: z.string().optional(),
});

const extraSchema = z.object({
  name: z.string().min(1),
  price: z.number().nonnegative(),
});

export const createVendorMenuItemSchema = z.object({
  name: z.string().min(2, 'Item name is required'),
  description: z.string().optional(),
  category: z.string().min(1, 'Category is required'),
  price: z.number().positive('Price must be greater than 0'),
  imageUri: z.string().optional(),
  isAvailable: z.boolean().optional(),
  offerDifferentSizes: z.boolean().optional(),
  sizes: z.array(portionSizeSchema).optional(),
  extras: z.array(extraSchema).optional(),
});

export const updateVendorMenuItemSchema = createVendorMenuItemSchema.partial();

export const setAvailabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
});

export const createVendorCategorySchema = z.object({
  label: z.string().min(1, 'Category name is required'),
  imageUrl: z.string().optional(),
});

export const updateVendorCategorySchema = z.object({
  label: z.string().min(1).optional(),
  imageUrl: z.string().optional(),
});

export const declineOrderSchema = z.object({
  reason: z.string().min(2, 'Give a reason for the decline'),
});

export const replyReviewSchema = z.object({
  reply: z.string().min(2, 'Reply cannot be empty'),
});

export const payoutAccountSchema = z.object({
  bankName: z.string().min(2),
  bankCode: z.string().optional(),
  accountNumber: z.string().regex(/^\d{10}$/, 'Account number must be 10 digits'),
  accountName: z.string().min(2),
  makeDefault: z.boolean().optional(),
});

export class VendorController extends BaseController {
  constructor(private readonly vendorSvc: VendorService = vendorService) {
    super();
    this.getStore = this.getStore.bind(this);
    this.updateStore = this.updateStore.bind(this);
    this.toggleStore = this.toggleStore.bind(this);
    this.listMenu = this.listMenu.bind(this);
    this.createMenuItem = this.createMenuItem.bind(this);
    this.updateMenuItem = this.updateMenuItem.bind(this);
    this.deleteMenuItem = this.deleteMenuItem.bind(this);
    this.setAvailability = this.setAvailability.bind(this);
    this.listCategories = this.listCategories.bind(this);
    this.createCategory = this.createCategory.bind(this);
    this.updateCategory = this.updateCategory.bind(this);
    this.deleteCategory = this.deleteCategory.bind(this);
    this.listOrders = this.listOrders.bind(this);
    this.getOrder = this.getOrder.bind(this);
    this.acceptOrder = this.acceptOrder.bind(this);
    this.declineOrder = this.declineOrder.bind(this);
    this.markReady = this.markReady.bind(this);
    this.handOver = this.handOver.bind(this);
    this.listReviews = this.listReviews.bind(this);
    this.replyReview = this.replyReview.bind(this);
    this.getEarningsSummary = this.getEarningsSummary.bind(this);
    this.getEarningsBreakdown = this.getEarningsBreakdown.bind(this);
    this.listPayoutAccounts = this.listPayoutAccounts.bind(this);
    this.addPayoutAccount = this.addPayoutAccount.bind(this);
    this.replaceDefaultPayoutAccount = this.replaceDefaultPayoutAccount.bind(this);
    this.setDefaultPayoutAccount = this.setDefaultPayoutAccount.bind(this);
    this.getPayoutHistory = this.getPayoutHistory.bind(this);
  }

  public async getStore(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const store = await this.vendorSvc.getStore(req.user!.userId);
      this.sendSuccess(res, store, 'Store profile retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async updateStore(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const store = await this.vendorSvc.updateStore(req.user!.userId, req.body);
      this.sendSuccess(res, store, 'Store updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async toggleStore(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.vendorSvc.toggleStore(req.user!.userId);
      this.sendSuccess(
        res,
        result,
        `Store is now ${result.isOpen ? 'open' : 'closed'}`
      );
    } catch (error) {
      next(error);
    }
  }

  public async listMenu(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const items = await this.vendorSvc.listMenu(req.user!.userId);
      this.sendSuccess(res, items, 'Menu retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async createMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await this.vendorSvc.createMenuItem(req.user!.userId, req.body);
      this.sendCreated(res, item, 'Menu item created successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await this.vendorSvc.updateMenuItem(
        req.user!.userId,
        req.params.itemId as string,
        req.body
      );
      this.sendSuccess(res, item, 'Menu item updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async deleteMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.vendorSvc.deleteMenuItem(req.user!.userId, req.params.itemId as string);
      this.sendSuccess(res, null, 'Menu item deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  public async setAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await this.vendorSvc.setMenuItemAvailability(
        req.user!.userId,
        req.params.itemId as string,
        req.body.isAvailable
      );
      this.sendSuccess(res, item, 'Menu item availability updated');
    } catch (error) {
      next(error);
    }
  }

  public async listCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const categories = await this.vendorSvc.listCategories(req.user!.userId);
      this.sendSuccess(res, categories, 'Categories retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async createCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const category = await this.vendorSvc.createCategory(req.user!.userId, req.body);
      this.sendCreated(res, category, 'Category created successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const category = await this.vendorSvc.updateCategory(
        req.user!.userId,
        req.params.label as string,
        req.body
      );
      this.sendSuccess(res, category, 'Category updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async deleteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.vendorSvc.deleteCategory(req.user!.userId, req.params.label as string);
      this.sendSuccess(res, null, 'Category deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  public async listOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status, page = '1', limit = '20' } = req.query;
      const result = await this.vendorSvc.listOrders(
        req.user!.userId,
        status as OrderStatus,
        parseInt(page as string, 10),
        parseInt(limit as string, 10)
      );
      this.sendPaginated(res, result, 'Orders retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await this.vendorSvc.getOrder(req.user!.userId, req.params.orderId as string);
      this.sendSuccess(res, order, 'Order retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async acceptOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await this.vendorSvc.acceptOrder(
        req.user!.userId,
        req.params.orderId as string
      );
      this.sendSuccess(res, order, 'Order accepted');
    } catch (error) {
      next(error);
    }
  }

  public async declineOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await this.vendorSvc.declineOrder(
        req.user!.userId,
        req.params.orderId as string,
        req.body.reason
      );
      this.sendSuccess(res, order, 'Order declined');
    } catch (error) {
      next(error);
    }
  }

  public async markReady(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await this.vendorSvc.markOrderReady(
        req.user!.userId,
        req.params.orderId as string
      );
      this.sendSuccess(res, order, 'Order marked ready for pickup');
    } catch (error) {
      next(error);
    }
  }

  public async handOver(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const order = await this.vendorSvc.handOverOrder(
        req.user!.userId,
        req.params.orderId as string
      );
      this.sendSuccess(res, order, 'Order handed to rider');
    } catch (error) {
      next(error);
    }
  }

  public async listReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = '1', limit = '20' } = req.query;
      const result = await this.vendorSvc.listReviews(
        req.user!.userId,
        parseInt(page as string, 10),
        parseInt(limit as string, 10)
      );
      this.sendPaginated(res, result, 'Reviews retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async replyReview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const review = await this.vendorSvc.replyToReview(
        req.user!.userId,
        req.params.reviewId as string,
        req.body.reply
      );
      this.sendSuccess(res, review, 'Reply saved');
    } catch (error) {
      next(error);
    }
  }

  public async getEarningsSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const summary = await this.vendorSvc.getEarningsSummary(req.user!.userId);
      this.sendSuccess(res, summary, 'Earnings summary retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getEarningsBreakdown(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rows = await this.vendorSvc.getEarningsBreakdown(req.user!.userId);
      this.sendSuccess(res, rows, 'Earnings breakdown retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async listPayoutAccounts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const accounts = await this.vendorSvc.listPayoutAccounts(req.user!.userId);
      this.sendSuccess(res, accounts, 'Payout accounts retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async addPayoutAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const accounts = await this.vendorSvc.addPayoutAccount(req.user!.userId, req.body);
      this.sendCreated(res, accounts, 'Payout account added');
    } catch (error) {
      next(error);
    }
  }

  public async replaceDefaultPayoutAccount(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const accounts = await this.vendorSvc.replaceDefaultPayoutAccount(
        req.user!.userId,
        req.body
      );
      this.sendSuccess(res, accounts, 'Default payout account updated');
    } catch (error) {
      next(error);
    }
  }

  public async setDefaultPayoutAccount(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const accounts = await this.vendorSvc.setDefaultPayoutAccount(
        req.user!.userId,
        req.params.accountId as string
      );
      this.sendSuccess(res, accounts, 'Default payout account set');
    } catch (error) {
      next(error);
    }
  }

  public async getPayoutHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const history = await this.vendorSvc.getPayoutHistory();
      this.sendSuccess(res, history, 'Payout history retrieved');
    } catch (error) {
      next(error);
    }
  }
}

export const vendorController = new VendorController();
