import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { AdminService, adminService } from '../services/admin.service';
import { UserRole, OrderStatus } from '../types';

export const toggleBlockSchema = z.object({
  isBlocked: z.boolean(),
});

export const forceCancelOrderSchema = z.object({
  reason: z.string().min(3, 'Cancellation reason is required'),
});

export const reassignRiderSchema = z.object({
  riderId: z.string().min(1, 'Rider ID is required'),
});

export const manualWalletAdjustmentSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  amount: z.number().positive('Amount must be positive in lowest currency denomination (cents)'),
  reason: z.string().min(3, 'Reason must be at least 3 characters'),
  type: z.enum(['CREDIT', 'DEBIT']),
});

export const reviewVerificationSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  approved: z.boolean(),
  rejectionReason: z.string().optional(),
});

export const riderPayoutConfigSchema = z.object({
  payoutDay: z.enum(['SUNDAY', 'SATURDAY', 'MONDAY']),
  minPayoutThreshold: z.number().min(0, 'Minimum threshold cannot be negative'),
  autoPayoutEnabled: z.boolean(),
});

export const triggerRiderPayoutSchema = z.object({
  riderUserIds: z.array(z.string()).optional(),
});

export const updatePlatformSettingsSchema = z.object({
  platformCommissionPercent: z.number().min(0).max(100).optional(),
  serviceFeePercent: z.number().min(0).max(50).optional(),
  minWithdrawalThreshold: z.number().min(0).optional(),
  orderTimeoutMinutes: z.number().min(1).max(60).optional(),
  maintenanceMode: z.boolean().optional(),
  supportPhone: z.string().optional(),
  supportEmail: z.string().email().optional(),
});

export class AdminController extends BaseController {
  constructor(private readonly adminSvc: AdminService = adminService) {
    super();
    this.getDashboardMetrics = this.getDashboardMetrics.bind(this);
    this.getUsers = this.getUsers.bind(this);
    this.getUserById = this.getUserById.bind(this);
    this.toggleUserBlock = this.toggleUserBlock.bind(this);
    this.getOrders = this.getOrders.bind(this);
    this.getOrderById = this.getOrderById.bind(this);
    this.forceCancelOrder = this.forceCancelOrder.bind(this);
    this.reassignRider = this.reassignRider.bind(this);
    this.getRestaurants = this.getRestaurants.bind(this);
    this.toggleRestaurantFeatured = this.toggleRestaurantFeatured.bind(this);
    this.getRidersLiveLocations = this.getRidersLiveLocations.bind(this);
    this.adjustUserWallet = this.adjustUserWallet.bind(this);
    this.getVerifications = this.getVerifications.bind(this);
    this.reviewVerification = this.reviewVerification.bind(this);
    this.getRiderPayoutConfig = this.getRiderPayoutConfig.bind(this);
    this.updateRiderPayoutConfig = this.updateRiderPayoutConfig.bind(this);
    this.triggerRiderPayouts = this.triggerRiderPayouts.bind(this);
    this.getRevenueAnalytics = this.getRevenueAnalytics.bind(this);
    this.getVendorPerformance = this.getVendorPerformance.bind(this);
    this.getRiderPerformance = this.getRiderPerformance.bind(this);
    this.getAuditLogs = this.getAuditLogs.bind(this);
    this.getPlatformSettings = this.getPlatformSettings.bind(this);
    this.updatePlatformSettings = this.updatePlatformSettings.bind(this);
  }

  public async getDashboardMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const metrics = await this.adminSvc.getDashboardMetrics();
      this.sendSuccess(res, metrics, 'Admin dashboard metrics retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const role = req.query.role as UserRole | undefined;
      const search = req.query.search as string | undefined;
      const isVerified = req.query.isVerified !== undefined ? req.query.isVerified === 'true' : undefined;
      const isBlocked = req.query.isBlocked !== undefined ? req.query.isBlocked === 'true' : undefined;

      const result = await this.adminSvc.getUsers({
        page,
        limit,
        role,
        search,
        isVerified,
        isBlocked,
      });

      this.sendSuccess(res, result, 'Users retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const result = await this.adminSvc.getUserById(id);
      this.sendSuccess(res, result, 'User details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async toggleUserBlock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { isBlocked } = req.body;
      const updatedUser = await this.adminSvc.toggleUserBlock(id, isBlocked);
      const action = isBlocked ? 'blocked' : 'unblocked';
      this.sendSuccess(res, updatedUser, `User successfully ${action}`);
    } catch (error) {
      next(error);
    }
  }

  public async getOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const status = req.query.status as OrderStatus | undefined;
      const restaurantId = req.query.restaurantId as string | undefined;
      const riderId = req.query.riderId as string | undefined;
      const isGift = req.query.isGift !== undefined ? req.query.isGift === 'true' : undefined;
      const isScheduled = req.query.isScheduled !== undefined ? req.query.isScheduled === 'true' : undefined;

      const result = await this.adminSvc.getOrders({
        page,
        limit,
        status,
        restaurantId,
        riderId,
        isGift,
        isScheduled,
      });

      this.sendSuccess(res, result, 'Orders retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const order = await this.adminSvc.getOrderById(id);
      this.sendSuccess(res, order, 'Order details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async forceCancelOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { reason } = req.body;
      const adminId = req.user!.userId;
      const order = await this.adminSvc.forceCancelOrder(id, adminId, reason);
      this.sendSuccess(res, order, 'Order force-cancelled and customer refunded successfully');
    } catch (error) {
      next(error);
    }
  }

  public async reassignRider(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { riderId } = req.body;
      const order = await this.adminSvc.reassignRider(id, riderId);
      this.sendSuccess(res, order, 'Rider reassigned successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getRestaurants(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const search = req.query.search as string | undefined;

      const result = await this.adminSvc.getRestaurants(page, limit, search);
      this.sendSuccess(res, result, 'Restaurants retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async toggleRestaurantFeatured(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const restaurant = await this.adminSvc.toggleRestaurantFeatured(id);
      this.sendSuccess(res, restaurant, 'Restaurant featured status updated');
    } catch (error) {
      next(error);
    }
  }

  public async getRidersLiveLocations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const locations = await this.adminSvc.getRidersLiveLocations();
      this.sendSuccess(res, locations, 'Live rider coordinates retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async adjustUserWallet(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const result = await this.adminSvc.adjustUserWallet(adminId, req.body);
      this.sendSuccess(res, result, 'Wallet adjusted successfully and ledger updated');
    } catch (error) {
      next(error);
    }
  }

  public async getVerifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const result = await this.adminSvc.getVerifications(page, limit);
      this.sendSuccess(res, result, 'Pending KYC partner verifications retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async reviewVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const result = await this.adminSvc.reviewVerification(adminId, req.body);
      const action = req.body.approved ? 'approved' : 'rejected';
      this.sendSuccess(res, result, `Partner KYC verification successfully ${action}`);
    } catch (error) {
      next(error);
    }
  }

  public async getRiderPayoutConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const config = await this.adminSvc.getRiderPayoutConfig();
      this.sendSuccess(res, config, 'Rider weekend payout schedule configuration retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async updateRiderPayoutConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await this.adminSvc.updateRiderPayoutConfig(req.body);
      this.sendSuccess(res, updated, 'Rider weekend payout schedule updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async triggerRiderPayouts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const { riderUserIds } = req.body;
      const result = await this.adminSvc.triggerRiderWeekendPayouts(adminId, riderUserIds);
      this.sendSuccess(
        res,
        result,
        `Processed weekend payouts for ${result.ridersProcessed} riders. Total paid: ₦${(result.totalAmountPaid / 100).toFixed(2)}`
      );
    } catch (error) {
      next(error);
    }
  }

  public async getRevenueAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { interval = 'daily', startDate, endDate } = req.query;
      const analytics = await this.adminSvc.getRevenueAnalytics(
        interval as 'daily' | 'weekly' | 'monthly',
        startDate as string,
        endDate as string
      );
      this.sendSuccess(res, analytics, 'Platform revenue analytics retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getVendorPerformance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const result = await this.adminSvc.getVendorPerformance(page, limit);
      this.sendPaginated(res, result, 'Vendor performance metrics retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getRiderPerformance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const result = await this.adminSvc.getRiderPerformance(page, limit);
      this.sendPaginated(res, result, 'Rider fleet performance metrics retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const { adminId, action, targetEntity, startDate, endDate } = req.query;

      const result = await this.adminSvc.getAuditLogs({
        page,
        limit,
        adminId: adminId as string,
        action: action as any,
        targetEntity: targetEntity as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
      });

      this.sendPaginated(res, result, 'System audit logs retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getPlatformSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const settings = await this.adminSvc.getPlatformSettings();
      this.sendSuccess(res, settings, 'Platform configuration settings retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async updatePlatformSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const adminName = (req.user as any).name || 'System Admin';
      const updated = await this.adminSvc.updatePlatformSettings(adminId, adminName, req.body);
      this.sendSuccess(res, updated, 'Platform settings updated successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const adminController = new AdminController();
