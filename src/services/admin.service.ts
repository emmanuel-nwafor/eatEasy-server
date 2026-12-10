import { Types } from 'mongoose';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { RestaurantRepository, restaurantRepository } from '../repositories/restaurant.repository';
import { WalletRepository, walletRepository } from '../repositories/wallet.repository';
import { WalletTransactionRepository, walletTransactionRepository } from '../repositories/wallet-transaction.repository';
import { RiderProfileRepository, riderProfileRepository } from '../repositories/rider-profile.repository';
import { VerificationRepository, verificationRepository } from '../repositories/verification.repository';
import { AuditLogRepository, auditLogRepository } from '../repositories/audit-log.repository';
import { PlatformSettingRepository, platformSettingRepository } from '../repositories/platform-setting.repository';
import { WalletService, walletService } from './wallet.service';
import { RedisService, redisService } from './redis.service';
import { ApiError } from '../utils/api-error';
import { escapeRegex } from '../utils/security.util';
import {
  IDashboardMetrics,
  IAdminUserFilter,
  IAdminOrderFilter,
  IManualWalletAdjustmentInput,
  IRiderLiveLocationItem,
  IAdminReviewVerificationInput,
  IRiderPayoutConfig,
  IUser,
  IOrder,
  IRestaurant,
  IPartnerVerification,
  IWalletTransaction,
  IPaginatedResult,
  OrderStatus,
  UserRole,
  VerificationStatus,
  WalletTransactionType,
  WalletTransactionStatus,
  PaymentStatus,
  PaymentMethod,
  AuditAction,
  IAuditLog,
  IAuditLogFilter,
  IAdminRevenueAnalytics,
  IVendorPerformanceItem,
  IRiderPerformanceItem,
  IPlatformSettings,
  IUpdatePlatformSettingsInput,
} from '../types';

export interface IAdminService {
  getDashboardMetrics(): Promise<IDashboardMetrics>;
  getUsers(filter: IAdminUserFilter): Promise<IPaginatedResult<IUser>>;
  getUserById(userId: string): Promise<{ user: IUser; wallet: any; verification?: IPartnerVerification | null }>;
  toggleUserBlock(userId: string, isBlocked: boolean): Promise<IUser>;
  getOrders(filter: IAdminOrderFilter): Promise<IPaginatedResult<IOrder>>;
  getOrderById(orderId: string): Promise<IOrder>;
  forceCancelOrder(orderId: string, adminId: string, reason: string): Promise<IOrder>;
  reassignRider(orderId: string, newRiderId: string): Promise<IOrder>;
  getRestaurants(page?: number, limit?: number, search?: string): Promise<IPaginatedResult<IRestaurant>>;
  toggleRestaurantFeatured(restaurantId: string): Promise<IRestaurant>;
  getRidersLiveLocations(): Promise<IRiderLiveLocationItem[]>;
  adjustUserWallet(adminId: string, input: IManualWalletAdjustmentInput): Promise<{ transaction: IWalletTransaction; newBalance: number }>;
  getVerifications(page?: number, limit?: number): Promise<IPaginatedResult<IPartnerVerification>>;
  reviewVerification(adminId: string, input: IAdminReviewVerificationInput): Promise<IPartnerVerification>;
  getRiderPayoutConfig(): Promise<IRiderPayoutConfig>;
  updateRiderPayoutConfig(newConfig: IRiderPayoutConfig): Promise<IRiderPayoutConfig>;
  triggerRiderWeekendPayouts(adminId: string, riderUserIds?: string[]): Promise<any>;
  getRevenueAnalytics(interval: 'daily' | 'weekly' | 'monthly', customStart?: string, customEnd?: string): Promise<IAdminRevenueAnalytics>;
  getVendorPerformance(page?: number, limit?: number): Promise<IPaginatedResult<IVendorPerformanceItem>>;
  getRiderPerformance(page?: number, limit?: number): Promise<IPaginatedResult<IRiderPerformanceItem>>;
  getAuditLogs(filter: IAuditLogFilter): Promise<IPaginatedResult<IAuditLog>>;
  getPlatformSettings(): Promise<IPlatformSettings>;
  updatePlatformSettings(adminId: string, adminName: string, input: IUpdatePlatformSettingsInput): Promise<IPlatformSettings>;
}

export class AdminService implements IAdminService {
  constructor(
    private readonly userRepo: UserRepository = userRepository,
    private readonly orderRepo: OrderRepository = orderRepository,
    private readonly restaurantRepo: RestaurantRepository = restaurantRepository,
    private readonly walletRepo: WalletRepository = walletRepository,
    private readonly txRepo: WalletTransactionRepository = walletTransactionRepository,
    private readonly riderRepo: RiderProfileRepository = riderProfileRepository,
    private readonly verificationRepo: VerificationRepository = verificationRepository,
    private readonly auditRepo: AuditLogRepository = auditLogRepository,
    private readonly settingsRepo: PlatformSettingRepository = platformSettingRepository,
    private readonly walletSvc: WalletService = walletService,
    private readonly redisSvc: RedisService = redisService
  ) {}

  public async getDashboardMetrics(): Promise<IDashboardMetrics> {
    const [orderMetrics, userCounts, totalWalletBalances] = await Promise.all([
      this.orderRepo.getOrderMetrics(),
      this.userRepo.getUserCounts(),
      this.walletRepo.getTotalBalance(),
    ]);

    let totalVolume = 0;
    let platformCommission = 0;
    let deliveryFees = 0;

    let totalOrders = 0;
    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let pendingOrders = 0;
    let scheduledOrders = 0;
    let inProgressOrders = 0;

    for (const group of orderMetrics) {
      const count = group.count || 0;
      totalOrders += count;

      if (group._id === OrderStatus.DELIVERED) {
        deliveredOrders += count;
        totalVolume += group.totalAmount || 0;
        deliveryFees += group.deliveryFee || 0;
        platformCommission += group.serviceFee || Math.round((group.totalAmount || 0) * 0.15);
      } else if (group._id === OrderStatus.CANCELLED) {
        cancelledOrders += count;
      } else if (group._id === OrderStatus.PENDING) {
        pendingOrders += count;
      } else if (group._id === OrderStatus.SCHEDULED) {
        scheduledOrders += count;
      } else {
        // PREPARING, CONFIRMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY
        inProgressOrders += count;
      }
    }

    return {
      revenue: {
        totalVolume,
        platformCommission,
        deliveryFees,
      },
      orders: {
        total: totalOrders,
        delivered: deliveredOrders,
        cancelled: cancelledOrders,
        pending: pendingOrders,
        scheduled: scheduledOrders,
        inProgress: inProgressOrders,
      },
      users: {
        total: userCounts.total,
        customers: userCounts.customers,
        restaurants: userCounts.restaurants,
        riders: userCounts.riders,
      },
      finances: {
        totalWalletBalances,
      },
    };
  }

  public async getUsers(filter: IAdminUserFilter): Promise<IPaginatedResult<IUser>> {
    const page = filter.page || 1;
    const limit = filter.limit || 20;

    const query: any = {};
    if (filter.role) {
      query.role = filter.role;
    }
    if (typeof filter.isVerified === 'boolean') {
      query.isVerified = filter.isVerified;
    }
    if (typeof filter.isBlocked === 'boolean') {
      query.isBlocked = filter.isBlocked;
    }
    if (filter.search) {
      const searchRegex = { $regex: escapeRegex(filter.search), $options: 'i' };
      query.$or = [{ name: searchRegex }, { email: searchRegex }, { phone: searchRegex }];
    }

    return this.userRepo.findPaginatedUsers(query, page, limit);
  }

  public async getUserById(
    userId: string
  ): Promise<{ user: IUser; wallet: any; verification?: IPartnerVerification | null }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    const wallet = await this.walletSvc.getBalance(user._id as any);
    let verification: IPartnerVerification | null = null;

    if (user.role === UserRole.RESTAURANT || user.role === UserRole.RIDER) {
      verification = await this.verificationRepo.findByUserId(user._id as any);
    }

    return { user, wallet, verification };
  }

  public async toggleUserBlock(userId: string, isBlocked: boolean): Promise<IUser> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (user.role === UserRole.ADMIN) {
      throw ApiError.badRequest('Administrators cannot be blocked');
    }

    const updatedUser = await this.userRepo.toggleBlockedStatus(userId, isBlocked);
    if (!updatedUser) {
      throw ApiError.internal('Failed to update user block status');
    }

    // Immediately propagate suspension to distributed Redis cache
    await this.redisSvc.setUserBlockedInCache(userId, isBlocked);

    if (isBlocked) {
      await this.redisSvc.setUserOffline(userId);
    }

    return updatedUser;
  }

  public async getOrders(filter: IAdminOrderFilter): Promise<IPaginatedResult<IOrder>> {
    const page = filter.page || 1;
    const limit = filter.limit || 20;

    const query: any = {};
    if (filter.status) {
      query.orderStatus = filter.status;
    }
    if (filter.restaurantId) {
      query.restaurantId = new Types.ObjectId(filter.restaurantId);
    }
    if (filter.riderId) {
      query.riderId = new Types.ObjectId(filter.riderId);
    }
    if (typeof filter.isGift === 'boolean') {
      query.isGift = filter.isGift;
    }
    if (typeof filter.isScheduled === 'boolean') {
      query.isScheduled = filter.isScheduled;
    }

    return this.orderRepo.findPaginatedOrders(query, page, limit);
  }

  public async getOrderById(orderId: string): Promise<IOrder> {
    const order = await this.orderRepo.findOrderWithDetails(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }
    return order;
  }

  public async forceCancelOrder(orderId: string, adminId: string, reason: string): Promise<IOrder> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    if (order.orderStatus === OrderStatus.DELIVERED) {
      throw ApiError.badRequest('Delivered orders cannot be cancelled');
    }

    if (order.orderStatus === OrderStatus.CANCELLED) {
      throw ApiError.badRequest('Order is already cancelled');
    }

    // Auto-refund customer if payment completed or via wallet
    if (
      order.paymentMethod === PaymentMethod.WALLET ||
      order.paymentStatus === PaymentStatus.COMPLETED
    ) {
      await this.walletSvc.refundOrder({
        userId: order.customerId as any,
        orderId: order._id as any,
        amount: order.totalAmount,
        reason: `Administrative cancellation: ${reason}`,
      });
      order.paymentStatus = PaymentStatus.REFUNDED;
    }

    // Free assigned rider
    if (order.riderId) {
      await this.riderRepo.clearActiveOrder(order.riderId as any);
    }

    order.orderStatus = OrderStatus.CANCELLED;
    order.cancellationReason = `Admin Force-Cancel (${adminId}): ${reason}`;
    order.statusTimeline.push({
      status: OrderStatus.CANCELLED,
      timestamp: new Date(),
      note: `Order force-cancelled by admin: ${reason}`,
    });

    await order.save();
    return order;
  }

  public async reassignRider(orderId: string, newRiderId: string): Promise<IOrder> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    if (
      order.orderStatus === OrderStatus.DELIVERED ||
      order.orderStatus === OrderStatus.CANCELLED
    ) {
      throw ApiError.badRequest('Cannot reassign rider for delivered or cancelled orders');
    }

    const newRiderUser = await this.userRepo.findById(newRiderId);
    if (!newRiderUser || newRiderUser.role !== UserRole.RIDER) {
      throw ApiError.badRequest('Invalid rider specified');
    }

    // Release old rider if assigned
    if (order.riderId) {
      await this.riderRepo.clearActiveOrder(order.riderId as any);
    }

    // Assign new rider
    order.riderId = new Types.ObjectId(newRiderId);
    order.statusTimeline.push({
      status: order.orderStatus,
      timestamp: new Date(),
      note: `Rider reassigned to ${newRiderUser.name} (${newRiderId}) by administrator`,
    });

    await this.riderRepo.assignActiveOrder(newRiderId, order._id as any);

    await order.save();
    return order;
  }

  public async getRestaurants(page = 1, limit = 20, search?: string): Promise<IPaginatedResult<IRestaurant>> {
    return this.restaurantRepo.findPaginatedWithOwners(page, limit, search);
  }

  public async toggleRestaurantFeatured(restaurantId: string): Promise<IRestaurant> {
    const restaurant = await this.restaurantRepo.toggleFeatured(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }
    return restaurant;
  }

  public async getRidersLiveLocations(): Promise<IRiderLiveLocationItem[]> {
    const riders = await this.riderRepo.findAllWithUser();

    const liveLocations: IRiderLiveLocationItem[] = [];

    for (const item of riders) {
      const user = item.userId;
      if (!user) continue;

      const riderId = user._id ? user._id.toString() : item.userId.toString();
      const isOnline = await this.redisSvc.isUserOnline(riderId);

      // Check redis real-time location cache or fallback to mongo coordinates
      let coordinates: [number, number] = [0, 0];
      const cachedLoc = await this.redisSvc.getJson<{ longitude: number; latitude: number }>(
        `rider:location:${riderId}`
      );

      if (cachedLoc && cachedLoc.longitude && cachedLoc.latitude) {
        coordinates = [cachedLoc.longitude, cachedLoc.latitude];
      } else if (item.currentLocation && Array.isArray(item.currentLocation.coordinates)) {
        coordinates = item.currentLocation.coordinates as [number, number];
      }

      liveLocations.push({
        riderId,
        name: user.name || 'Unknown Rider',
        phone: user.phone,
        vehicleType: item.vehicleType || 'MOTORCYCLE',
        vehiclePlate: item.vehiclePlate || 'N/A',
        isAvailable: item.isAvailable,
        coordinates,
        isOnline: isOnline || !!user.isOnline,
        activeOrderId: item.activeOrderId ? item.activeOrderId.toString() : undefined,
      });
    }

    return liveLocations;
  }

  public async adjustUserWallet(
    adminId: string,
    input: IManualWalletAdjustmentInput
  ): Promise<{ transaction: IWalletTransaction; newBalance: number }> {
    const { userId, amount, reason, type } = input;

    if (amount <= 0) {
      throw ApiError.badRequest('Adjustment amount must be strictly greater than 0');
    }

    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw ApiError.notFound('Target user not found');
    }

    const wallet = await this.walletSvc.getOrCreateWallet(userId);
    const reference = `ADMIN-${type}-${userId}-${Date.now()}`;

    let updatedWallet: any;

    if (type === 'CREDIT') {
      updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id as any, amount);
    } else {
      if (wallet.balance < amount) {
        throw ApiError.badRequest(
          `Insufficient wallet balance. Current: $${(wallet.balance / 100).toFixed(2)}, Deduction: $${(amount / 100).toFixed(2)}`
        );
      }
      updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id as any, amount);
    }

    if (!updatedWallet) {
      throw ApiError.internal('Failed to update wallet balance');
    }

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: new Types.ObjectId(userId),
      type: WalletTransactionType.ADMIN_ADJUSTMENT,
      amount: type === 'CREDIT' ? amount : -amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference,
      description: `Administrative ${type}: ${reason} (by Admin ${adminId})`,
      status: WalletTransactionStatus.SUCCESS,
      metadata: { adminId, reason, adjustmentType: type },
    } as any);

    return {
      transaction,
      newBalance: updatedWallet.balance,
    };
  }

  public async getVerifications(page = 1, limit = 20): Promise<IPaginatedResult<IPartnerVerification>> {
    return this.verificationRepo.findPendingVerifications(page, limit);
  }

  public async reviewVerification(
    adminId: string,
    input: IAdminReviewVerificationInput
  ): Promise<IPartnerVerification> {
    const status = input.approved ? VerificationStatus.VERIFIED : VerificationStatus.REJECTED;

    const verification = await this.verificationRepo.updateVerificationStatus(
      input.userId,
      status,
      adminId,
      input.rejectionReason
    );

    if (!verification) {
      throw ApiError.notFound('Partner verification record not found');
    }

    if (input.approved) {
      await this.userRepo.updateById(input.userId, { $set: { isVerified: true } });
    }

    return verification;
  }

  public async getRiderPayoutConfig(): Promise<IRiderPayoutConfig> {
    const cached = await this.redisSvc.getJson<IRiderPayoutConfig>('config:payout:riders');
    if (cached) return cached;
    return {
      payoutDay: 'SUNDAY',
      minPayoutThreshold: 2000, // $20.00 in cents
      autoPayoutEnabled: true,
    };
  }

  public async updateRiderPayoutConfig(newConfig: IRiderPayoutConfig): Promise<IRiderPayoutConfig> {
    await this.redisSvc.setJson('config:payout:riders', newConfig);
    return newConfig;
  }

  public async triggerRiderWeekendPayouts(adminId: string, riderUserIds?: string[]): Promise<any> {
    const config = await this.getRiderPayoutConfig();
    return this.walletSvc.processRiderWeekendPayouts(adminId, config.minPayoutThreshold, riderUserIds);
  }

  public async getRevenueAnalytics(
    interval: 'daily' | 'weekly' | 'monthly' = 'daily',
    customStart?: string,
    customEnd?: string
  ): Promise<IAdminRevenueAnalytics> {
    const now = new Date();
    let startDate: Date;
    let endDate: Date = now;

    if (customStart && customEnd) {
      startDate = new Date(customStart);
      endDate = new Date(customEnd);
    } else if (interval === 'monthly') {
      startDate = new Date(now.getFullYear(), 0, 1); // year-to-date
    } else if (interval === 'weekly') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 90); // last 90 days
    } else {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 30); // last 30 days
    }

    const rawData = await this.orderRepo.getAdminRevenueTimeSeries(startDate, endDate, interval);

    let totalGmv = 0;
    let totalCommission = 0;
    let totalDeliveryFees = 0;
    let totalOrders = 0;

    const timeSeries = rawData.map((item: any) => {
      const gmv = item.gmv || 0;
      const commission = item.serviceFee || Math.round(gmv * 0.15);
      const deliveryFees = item.deliveryFees || 0;
      const orders = item.orders || 0;

      totalGmv += gmv;
      totalCommission += commission;
      totalDeliveryFees += deliveryFees;
      totalOrders += orders;

      return {
        date: item._id,
        gmv,
        commission,
        deliveryFees,
        orders,
      };
    });

    return {
      interval,
      startDate,
      endDate,
      summary: {
        totalGmv,
        totalCommission,
        totalDeliveryFees,
        totalOrders,
        growthPercentage: 0,
      },
      timeSeries,
    };
  }

  public async getVendorPerformance(page = 1, limit = 20): Promise<IPaginatedResult<IVendorPerformanceItem>> {
    const restaurantsPaginated = await this.restaurantRepo.findPaginatedWithOwners(page, limit);

    const vendorPerformanceItems: IVendorPerformanceItem[] = await Promise.all(
      restaurantsPaginated.data.map(async (rest: any) => {
        const stats = await this.orderRepo.getVendorOrdersAggregation(rest._id);

        let totalOrders = 0;
        let completedOrders = 0;
        let cancelledOrders = 0;

        for (const item of stats.statusGroups) {
          totalOrders += item.count || 0;
          if (item._id === OrderStatus.DELIVERED) completedOrders = item.count;
          if (item._id === OrderStatus.CANCELLED) cancelledOrders = item.count;
        }

        const gmv = stats.totals.totalGross || 0;
        const commissionPaid = Math.round(gmv * 0.15);

        return {
          restaurantId: rest._id.toString(),
          name: rest.name,
          ownerName: rest.ownerId?.name || 'N/A',
          ownerEmail: rest.ownerId?.email || 'N/A',
          totalOrders,
          completedOrders,
          cancelledOrders,
          gmv,
          commissionPaid,
          rating: rest.rating || 5.0,
          ratingCount: rest.ratingCount || 0,
          isOpen: rest.isOpen || false,
        };
      })
    );

    return {
      data: vendorPerformanceItems,
      pagination: restaurantsPaginated.pagination,
    };
  }

  public async getRiderPerformance(page = 1, limit = 20): Promise<IPaginatedResult<IRiderPerformanceItem>> {
    const allRiders = await this.riderRepo.findAllWithUser();
    const skip = (page - 1) * limit;
    const paginatedRiders = allRiders.slice(skip, skip + limit);

    const riderItems: IRiderPerformanceItem[] = await Promise.all(
      paginatedRiders.map(async (rider: any) => {
        const metrics = await this.orderRepo.getRiderEarningsMetrics(rider.userId?._id || rider.userId);

        return {
          riderId: rider.userId?._id ? rider.userId._id.toString() : rider.userId.toString(),
          name: rider.userId?.name || 'Rider',
          phone: rider.userId?.phone,
          vehicleType: rider.vehicleType || 'MOTORCYCLE',
          vehiclePlate: rider.vehiclePlate || 'N/A',
          completedDeliveries: metrics.allTime?.deliveries || rider.totalDeliveries || 0,
          totalEarnings: (metrics.allTime?.deliveryFees || 0) + (metrics.allTime?.tips || 0),
          rating: rider.rating || 5.0,
          totalDeliveries: rider.totalDeliveries || 0,
          isAvailable: rider.isAvailable || false,
          isOnline: rider.userId?.isOnline || false,
        };
      })
    );

    return {
      data: riderItems,
      pagination: {
        page,
        limit,
        total: allRiders.length,
        totalPages: Math.ceil(allRiders.length / limit),
      },
    };
  }

  public async getAuditLogs(filter: IAuditLogFilter): Promise<IPaginatedResult<IAuditLog>> {
    return this.auditRepo.findPaginatedLogs(filter);
  }

  public async getPlatformSettings(): Promise<IPlatformSettings> {
    const doc = await this.settingsRepo.getSettings();
    return {
      platformCommissionPercent: doc.platformCommissionPercent,
      serviceFeePercent: doc.serviceFeePercent,
      minWithdrawalThreshold: doc.minWithdrawalThreshold,
      orderTimeoutMinutes: doc.orderTimeoutMinutes,
      maintenanceMode: doc.maintenanceMode,
      supportPhone: doc.supportPhone,
      supportEmail: doc.supportEmail,
      referralProgram: doc.referralProgram,
      updatedAt: doc.updatedAt,
      updatedBy: doc.updatedBy,
    };
  }

  public async updatePlatformSettings(
    adminId: string,
    adminName: string,
    input: IUpdatePlatformSettingsInput
  ): Promise<IPlatformSettings> {
    const updated = await this.settingsRepo.updateSettings(input, `${adminName} (${adminId})`);

    // Audit log
    await this.auditRepo.create({
      adminId: new Types.ObjectId(adminId),
      adminName,
      adminEmail: 'admin@eateasy.ng',
      action: AuditAction.SETTINGS_UPDATED,
      targetEntity: 'PlatformSetting',
      targetId: updated._id.toString(),
      details: input,
    } as any);

    return {
      platformCommissionPercent: updated.platformCommissionPercent,
      serviceFeePercent: updated.serviceFeePercent,
      minWithdrawalThreshold: updated.minWithdrawalThreshold,
      orderTimeoutMinutes: updated.orderTimeoutMinutes,
      maintenanceMode: updated.maintenanceMode,
      supportPhone: updated.supportPhone,
      supportEmail: updated.supportEmail,
      referralProgram: updated.referralProgram,
      updatedAt: updated.updatedAt,
      updatedBy: updated.updatedBy,
    };
  }
}

export const adminService = new AdminService();
