"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminService = exports.AdminService = void 0;
const mongoose_1 = require("mongoose");
const user_repository_1 = require("../repositories/user.repository");
const order_repository_1 = require("../repositories/order.repository");
const restaurant_repository_1 = require("../repositories/restaurant.repository");
const wallet_repository_1 = require("../repositories/wallet.repository");
const wallet_transaction_repository_1 = require("../repositories/wallet-transaction.repository");
const rider_profile_repository_1 = require("../repositories/rider-profile.repository");
const verification_repository_1 = require("../repositories/verification.repository");
const audit_log_repository_1 = require("../repositories/audit-log.repository");
const platform_setting_repository_1 = require("../repositories/platform-setting.repository");
const wallet_service_1 = require("./wallet.service");
const redis_service_1 = require("./redis.service");
const api_error_1 = require("../utils/api-error");
const security_util_1 = require("../utils/security.util");
const types_1 = require("../types");
class AdminService {
    userRepo;
    orderRepo;
    restaurantRepo;
    walletRepo;
    txRepo;
    riderRepo;
    verificationRepo;
    auditRepo;
    settingsRepo;
    walletSvc;
    redisSvc;
    constructor(userRepo = user_repository_1.userRepository, orderRepo = order_repository_1.orderRepository, restaurantRepo = restaurant_repository_1.restaurantRepository, walletRepo = wallet_repository_1.walletRepository, txRepo = wallet_transaction_repository_1.walletTransactionRepository, riderRepo = rider_profile_repository_1.riderProfileRepository, verificationRepo = verification_repository_1.verificationRepository, auditRepo = audit_log_repository_1.auditLogRepository, settingsRepo = platform_setting_repository_1.platformSettingRepository, walletSvc = wallet_service_1.walletService, redisSvc = redis_service_1.redisService) {
        this.userRepo = userRepo;
        this.orderRepo = orderRepo;
        this.restaurantRepo = restaurantRepo;
        this.walletRepo = walletRepo;
        this.txRepo = txRepo;
        this.riderRepo = riderRepo;
        this.verificationRepo = verificationRepo;
        this.auditRepo = auditRepo;
        this.settingsRepo = settingsRepo;
        this.walletSvc = walletSvc;
        this.redisSvc = redisSvc;
    }
    async getDashboardMetrics() {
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
            if (group._id === types_1.OrderStatus.DELIVERED) {
                deliveredOrders += count;
                totalVolume += group.totalAmount || 0;
                deliveryFees += group.deliveryFee || 0;
                platformCommission += group.serviceFee || Math.round((group.totalAmount || 0) * 0.15);
            }
            else if (group._id === types_1.OrderStatus.CANCELLED) {
                cancelledOrders += count;
            }
            else if (group._id === types_1.OrderStatus.PENDING) {
                pendingOrders += count;
            }
            else if (group._id === types_1.OrderStatus.SCHEDULED) {
                scheduledOrders += count;
            }
            else {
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
    async getUsers(filter) {
        const page = filter.page || 1;
        const limit = filter.limit || 20;
        const query = {};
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
            const searchRegex = { $regex: (0, security_util_1.escapeRegex)(filter.search), $options: 'i' };
            query.$or = [{ name: searchRegex }, { email: searchRegex }, { phone: searchRegex }];
        }
        return this.userRepo.findPaginatedUsers(query, page, limit);
    }
    async getUserById(userId) {
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw api_error_1.ApiError.notFound('User not found');
        }
        const wallet = await this.walletSvc.getBalance(user._id);
        let verification = null;
        if (user.role === types_1.UserRole.RESTAURANT || user.role === types_1.UserRole.RIDER) {
            verification = await this.verificationRepo.findByUserId(user._id);
        }
        return { user, wallet, verification };
    }
    async toggleUserBlock(userId, isBlocked) {
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw api_error_1.ApiError.notFound('User not found');
        }
        if (user.role === types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.badRequest('Administrators cannot be blocked');
        }
        const updatedUser = await this.userRepo.toggleBlockedStatus(userId, isBlocked);
        if (!updatedUser) {
            throw api_error_1.ApiError.internal('Failed to update user block status');
        }
        // Immediately propagate suspension to distributed Redis cache
        await this.redisSvc.setUserBlockedInCache(userId, isBlocked);
        if (isBlocked) {
            await this.redisSvc.setUserOffline(userId);
        }
        return updatedUser;
    }
    async getOrders(filter) {
        const page = filter.page || 1;
        const limit = filter.limit || 20;
        const query = {};
        if (filter.status) {
            query.orderStatus = filter.status;
        }
        if (filter.restaurantId) {
            query.restaurantId = new mongoose_1.Types.ObjectId(filter.restaurantId);
        }
        if (filter.riderId) {
            query.riderId = new mongoose_1.Types.ObjectId(filter.riderId);
        }
        if (typeof filter.isGift === 'boolean') {
            query.isGift = filter.isGift;
        }
        if (typeof filter.isScheduled === 'boolean') {
            query.isScheduled = filter.isScheduled;
        }
        return this.orderRepo.findPaginatedOrders(query, page, limit);
    }
    async getOrderById(orderId) {
        const order = await this.orderRepo.findOrderWithDetails(orderId);
        if (!order) {
            throw api_error_1.ApiError.notFound('Order not found');
        }
        return order;
    }
    async forceCancelOrder(orderId, adminId, reason) {
        const order = await this.orderRepo.findById(orderId);
        if (!order) {
            throw api_error_1.ApiError.notFound('Order not found');
        }
        if (order.orderStatus === types_1.OrderStatus.DELIVERED) {
            throw api_error_1.ApiError.badRequest('Delivered orders cannot be cancelled');
        }
        if (order.orderStatus === types_1.OrderStatus.CANCELLED) {
            throw api_error_1.ApiError.badRequest('Order is already cancelled');
        }
        // Auto-refund customer if payment completed or via wallet
        if (order.paymentMethod === types_1.PaymentMethod.WALLET ||
            order.paymentStatus === types_1.PaymentStatus.COMPLETED) {
            await this.walletSvc.refundOrder({
                userId: order.customerId,
                orderId: order._id,
                amount: order.totalAmount,
                reason: `Administrative cancellation: ${reason}`,
            });
            order.paymentStatus = types_1.PaymentStatus.REFUNDED;
        }
        // Free assigned rider
        if (order.riderId) {
            await this.riderRepo.clearActiveOrder(order.riderId);
        }
        order.orderStatus = types_1.OrderStatus.CANCELLED;
        order.cancellationReason = `Admin Force-Cancel (${adminId}): ${reason}`;
        order.statusTimeline.push({
            status: types_1.OrderStatus.CANCELLED,
            timestamp: new Date(),
            note: `Order force-cancelled by admin: ${reason}`,
        });
        await order.save();
        return order;
    }
    async reassignRider(orderId, newRiderId) {
        const order = await this.orderRepo.findById(orderId);
        if (!order) {
            throw api_error_1.ApiError.notFound('Order not found');
        }
        if (order.orderStatus === types_1.OrderStatus.DELIVERED ||
            order.orderStatus === types_1.OrderStatus.CANCELLED) {
            throw api_error_1.ApiError.badRequest('Cannot reassign rider for delivered or cancelled orders');
        }
        const newRiderUser = await this.userRepo.findById(newRiderId);
        if (!newRiderUser || newRiderUser.role !== types_1.UserRole.RIDER) {
            throw api_error_1.ApiError.badRequest('Invalid rider specified');
        }
        // Release old rider if assigned
        if (order.riderId) {
            await this.riderRepo.clearActiveOrder(order.riderId);
        }
        // Assign new rider
        order.riderId = new mongoose_1.Types.ObjectId(newRiderId);
        order.statusTimeline.push({
            status: order.orderStatus,
            timestamp: new Date(),
            note: `Rider reassigned to ${newRiderUser.name} (${newRiderId}) by administrator`,
        });
        await this.riderRepo.assignActiveOrder(newRiderId, order._id);
        await order.save();
        return order;
    }
    async getRestaurants(page = 1, limit = 20, search) {
        return this.restaurantRepo.findPaginatedWithOwners(page, limit, search);
    }
    async toggleRestaurantFeatured(restaurantId) {
        const restaurant = await this.restaurantRepo.toggleFeatured(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        return restaurant;
    }
    async getRidersLiveLocations() {
        const riders = await this.riderRepo.findAllWithUser();
        const liveLocations = [];
        for (const item of riders) {
            const user = item.userId;
            if (!user)
                continue;
            const riderId = user._id ? user._id.toString() : item.userId.toString();
            const isOnline = await this.redisSvc.isUserOnline(riderId);
            // Check redis real-time location cache or fallback to mongo coordinates
            let coordinates = [0, 0];
            const cachedLoc = await this.redisSvc.getJson(`rider:location:${riderId}`);
            if (cachedLoc && cachedLoc.longitude && cachedLoc.latitude) {
                coordinates = [cachedLoc.longitude, cachedLoc.latitude];
            }
            else if (item.currentLocation && Array.isArray(item.currentLocation.coordinates)) {
                coordinates = item.currentLocation.coordinates;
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
    async adjustUserWallet(adminId, input) {
        const { userId, amount, reason, type } = input;
        if (amount <= 0) {
            throw api_error_1.ApiError.badRequest('Adjustment amount must be strictly greater than 0');
        }
        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw api_error_1.ApiError.notFound('Target user not found');
        }
        const wallet = await this.walletSvc.getOrCreateWallet(userId);
        const reference = `ADMIN-${type}-${userId}-${Date.now()}`;
        let updatedWallet;
        if (type === 'CREDIT') {
            updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id, amount);
        }
        else {
            if (wallet.balance < amount) {
                throw api_error_1.ApiError.badRequest(`Insufficient wallet balance. Current: $${(wallet.balance / 100).toFixed(2)}, Deduction: $${(amount / 100).toFixed(2)}`);
            }
            updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id, amount);
        }
        if (!updatedWallet) {
            throw api_error_1.ApiError.internal('Failed to update wallet balance');
        }
        const transaction = await this.txRepo.create({
            walletId: wallet._id,
            userId: new mongoose_1.Types.ObjectId(userId),
            type: types_1.WalletTransactionType.ADMIN_ADJUSTMENT,
            amount: type === 'CREDIT' ? amount : -amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference,
            description: `Administrative ${type}: ${reason} (by Admin ${adminId})`,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: { adminId, reason, adjustmentType: type },
        });
        return {
            transaction,
            newBalance: updatedWallet.balance,
        };
    }
    async getVerifications(page = 1, limit = 20) {
        return this.verificationRepo.findPendingVerifications(page, limit);
    }
    async reviewVerification(adminId, input) {
        const status = input.approved ? types_1.VerificationStatus.VERIFIED : types_1.VerificationStatus.REJECTED;
        const verification = await this.verificationRepo.updateVerificationStatus(input.userId, status, adminId, input.rejectionReason);
        if (!verification) {
            throw api_error_1.ApiError.notFound('Partner verification record not found');
        }
        if (input.approved) {
            await this.userRepo.updateById(input.userId, { $set: { isVerified: true } });
        }
        return verification;
    }
    async getRiderPayoutConfig() {
        const cached = await this.redisSvc.getJson('config:payout:riders');
        if (cached)
            return cached;
        return {
            payoutDay: 'SUNDAY',
            minPayoutThreshold: 2000, // $20.00 in cents
            autoPayoutEnabled: true,
        };
    }
    async updateRiderPayoutConfig(newConfig) {
        await this.redisSvc.setJson('config:payout:riders', newConfig);
        return newConfig;
    }
    async triggerRiderWeekendPayouts(adminId, riderUserIds) {
        const config = await this.getRiderPayoutConfig();
        return this.walletSvc.processRiderWeekendPayouts(adminId, config.minPayoutThreshold, riderUserIds);
    }
    async getRevenueAnalytics(interval = 'daily', customStart, customEnd) {
        const now = new Date();
        let startDate;
        let endDate = now;
        if (customStart && customEnd) {
            startDate = new Date(customStart);
            endDate = new Date(customEnd);
        }
        else if (interval === 'monthly') {
            startDate = new Date(now.getFullYear(), 0, 1); // year-to-date
        }
        else if (interval === 'weekly') {
            startDate = new Date(now);
            startDate.setDate(now.getDate() - 90); // last 90 days
        }
        else {
            startDate = new Date(now);
            startDate.setDate(now.getDate() - 30); // last 30 days
        }
        const rawData = await this.orderRepo.getAdminRevenueTimeSeries(startDate, endDate, interval);
        let totalGmv = 0;
        let totalCommission = 0;
        let totalDeliveryFees = 0;
        let totalOrders = 0;
        const timeSeries = rawData.map((item) => {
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
    async getVendorPerformance(page = 1, limit = 20) {
        const restaurantsPaginated = await this.restaurantRepo.findPaginatedWithOwners(page, limit);
        const vendorPerformanceItems = await Promise.all(restaurantsPaginated.data.map(async (rest) => {
            const stats = await this.orderRepo.getVendorOrdersAggregation(rest._id);
            let totalOrders = 0;
            let completedOrders = 0;
            let cancelledOrders = 0;
            for (const item of stats.statusGroups) {
                totalOrders += item.count || 0;
                if (item._id === types_1.OrderStatus.DELIVERED)
                    completedOrders = item.count;
                if (item._id === types_1.OrderStatus.CANCELLED)
                    cancelledOrders = item.count;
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
        }));
        return {
            data: vendorPerformanceItems,
            pagination: restaurantsPaginated.pagination,
        };
    }
    async getRiderPerformance(page = 1, limit = 20) {
        const allRiders = await this.riderRepo.findAllWithUser();
        const skip = (page - 1) * limit;
        const paginatedRiders = allRiders.slice(skip, skip + limit);
        const riderItems = await Promise.all(paginatedRiders.map(async (rider) => {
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
        }));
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
    async getAuditLogs(filter) {
        return this.auditRepo.findPaginatedLogs(filter);
    }
    async getPlatformSettings() {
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
    async updatePlatformSettings(adminId, adminName, input) {
        const updated = await this.settingsRepo.updateSettings(input, `${adminName} (${adminId})`);
        // Audit log
        await this.auditRepo.create({
            adminId: new mongoose_1.Types.ObjectId(adminId),
            adminName,
            adminEmail: 'admin@eateasy.ng',
            action: types_1.AuditAction.SETTINGS_UPDATED,
            targetEntity: 'PlatformSetting',
            targetId: updated._id.toString(),
            details: input,
        });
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
exports.AdminService = AdminService;
exports.adminService = new AdminService();
//# sourceMappingURL=admin.service.js.map