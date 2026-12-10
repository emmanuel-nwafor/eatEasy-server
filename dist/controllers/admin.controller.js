"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminController = exports.AdminController = exports.updatePlatformSettingsSchema = exports.triggerRiderPayoutSchema = exports.riderPayoutConfigSchema = exports.reviewVerificationSchema = exports.manualWalletAdjustmentSchema = exports.reassignRiderSchema = exports.forceCancelOrderSchema = exports.toggleBlockSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const admin_service_1 = require("../services/admin.service");
exports.toggleBlockSchema = zod_1.z.object({
    isBlocked: zod_1.z.boolean(),
});
exports.forceCancelOrderSchema = zod_1.z.object({
    reason: zod_1.z.string().min(3, 'Cancellation reason is required'),
});
exports.reassignRiderSchema = zod_1.z.object({
    riderId: zod_1.z.string().min(1, 'Rider ID is required'),
});
exports.manualWalletAdjustmentSchema = zod_1.z.object({
    userId: zod_1.z.string().min(1, 'User ID is required'),
    amount: zod_1.z.number().positive('Amount must be positive in lowest currency denomination (cents)'),
    reason: zod_1.z.string().min(3, 'Reason must be at least 3 characters'),
    type: zod_1.z.enum(['CREDIT', 'DEBIT']),
});
exports.reviewVerificationSchema = zod_1.z.object({
    userId: zod_1.z.string().min(1, 'User ID is required'),
    approved: zod_1.z.boolean(),
    rejectionReason: zod_1.z.string().optional(),
});
exports.riderPayoutConfigSchema = zod_1.z.object({
    payoutDay: zod_1.z.enum(['SUNDAY', 'SATURDAY', 'MONDAY']),
    minPayoutThreshold: zod_1.z.number().min(0, 'Minimum threshold cannot be negative'),
    autoPayoutEnabled: zod_1.z.boolean(),
});
exports.triggerRiderPayoutSchema = zod_1.z.object({
    riderUserIds: zod_1.z.array(zod_1.z.string()).optional(),
});
exports.updatePlatformSettingsSchema = zod_1.z.object({
    platformCommissionPercent: zod_1.z.number().min(0).max(100).optional(),
    serviceFeePercent: zod_1.z.number().min(0).max(50).optional(),
    minWithdrawalThreshold: zod_1.z.number().min(0).optional(),
    orderTimeoutMinutes: zod_1.z.number().min(1).max(60).optional(),
    maintenanceMode: zod_1.z.boolean().optional(),
    supportPhone: zod_1.z.string().optional(),
    supportEmail: zod_1.z.string().email().optional(),
});
class AdminController extends base_controller_1.BaseController {
    adminSvc;
    constructor(adminSvc = admin_service_1.adminService) {
        super();
        this.adminSvc = adminSvc;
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
    async getDashboardMetrics(req, res, next) {
        try {
            const metrics = await this.adminSvc.getDashboardMetrics();
            this.sendSuccess(res, metrics, 'Admin dashboard metrics retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getUsers(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const role = req.query.role;
            const search = req.query.search;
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
        }
        catch (error) {
            next(error);
        }
    }
    async getUserById(req, res, next) {
        try {
            const id = req.params.id;
            const result = await this.adminSvc.getUserById(id);
            this.sendSuccess(res, result, 'User details retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async toggleUserBlock(req, res, next) {
        try {
            const id = req.params.id;
            const { isBlocked } = req.body;
            const updatedUser = await this.adminSvc.toggleUserBlock(id, isBlocked);
            const action = isBlocked ? 'blocked' : 'unblocked';
            this.sendSuccess(res, updatedUser, `User successfully ${action}`);
        }
        catch (error) {
            next(error);
        }
    }
    async getOrders(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const status = req.query.status;
            const restaurantId = req.query.restaurantId;
            const riderId = req.query.riderId;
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
        }
        catch (error) {
            next(error);
        }
    }
    async getOrderById(req, res, next) {
        try {
            const id = req.params.id;
            const order = await this.adminSvc.getOrderById(id);
            this.sendSuccess(res, order, 'Order details retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async forceCancelOrder(req, res, next) {
        try {
            const id = req.params.id;
            const { reason } = req.body;
            const adminId = req.user.userId;
            const order = await this.adminSvc.forceCancelOrder(id, adminId, reason);
            this.sendSuccess(res, order, 'Order force-cancelled and customer refunded successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async reassignRider(req, res, next) {
        try {
            const id = req.params.id;
            const { riderId } = req.body;
            const order = await this.adminSvc.reassignRider(id, riderId);
            this.sendSuccess(res, order, 'Rider reassigned successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getRestaurants(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const search = req.query.search;
            const result = await this.adminSvc.getRestaurants(page, limit, search);
            this.sendSuccess(res, result, 'Restaurants retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async toggleRestaurantFeatured(req, res, next) {
        try {
            const id = req.params.id;
            const restaurant = await this.adminSvc.toggleRestaurantFeatured(id);
            this.sendSuccess(res, restaurant, 'Restaurant featured status updated');
        }
        catch (error) {
            next(error);
        }
    }
    async getRidersLiveLocations(req, res, next) {
        try {
            const locations = await this.adminSvc.getRidersLiveLocations();
            this.sendSuccess(res, locations, 'Live rider coordinates retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async adjustUserWallet(req, res, next) {
        try {
            const adminId = req.user.userId;
            const result = await this.adminSvc.adjustUserWallet(adminId, req.body);
            this.sendSuccess(res, result, 'Wallet adjusted successfully and ledger updated');
        }
        catch (error) {
            next(error);
        }
    }
    async getVerifications(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const result = await this.adminSvc.getVerifications(page, limit);
            this.sendSuccess(res, result, 'Pending KYC partner verifications retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async reviewVerification(req, res, next) {
        try {
            const adminId = req.user.userId;
            const result = await this.adminSvc.reviewVerification(adminId, req.body);
            const action = req.body.approved ? 'approved' : 'rejected';
            this.sendSuccess(res, result, `Partner KYC verification successfully ${action}`);
        }
        catch (error) {
            next(error);
        }
    }
    async getRiderPayoutConfig(req, res, next) {
        try {
            const config = await this.adminSvc.getRiderPayoutConfig();
            this.sendSuccess(res, config, 'Rider weekend payout schedule configuration retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async updateRiderPayoutConfig(req, res, next) {
        try {
            const updated = await this.adminSvc.updateRiderPayoutConfig(req.body);
            this.sendSuccess(res, updated, 'Rider weekend payout schedule updated successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async triggerRiderPayouts(req, res, next) {
        try {
            const adminId = req.user.userId;
            const { riderUserIds } = req.body;
            const result = await this.adminSvc.triggerRiderWeekendPayouts(adminId, riderUserIds);
            this.sendSuccess(res, result, `Processed weekend payouts for ${result.ridersProcessed} riders. Total paid: ₦${(result.totalAmountPaid / 100).toFixed(2)}`);
        }
        catch (error) {
            next(error);
        }
    }
    async getRevenueAnalytics(req, res, next) {
        try {
            const { interval = 'daily', startDate, endDate } = req.query;
            const analytics = await this.adminSvc.getRevenueAnalytics(interval, startDate, endDate);
            this.sendSuccess(res, analytics, 'Platform revenue analytics retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getVendorPerformance(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const result = await this.adminSvc.getVendorPerformance(page, limit);
            this.sendPaginated(res, result, 'Vendor performance metrics retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getRiderPerformance(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const result = await this.adminSvc.getRiderPerformance(page, limit);
            this.sendPaginated(res, result, 'Rider fleet performance metrics retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getAuditLogs(req, res, next) {
        try {
            const page = req.query.page ? parseInt(req.query.page, 10) : 1;
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
            const { adminId, action, targetEntity, startDate, endDate } = req.query;
            const result = await this.adminSvc.getAuditLogs({
                page,
                limit,
                adminId: adminId,
                action: action,
                targetEntity: targetEntity,
                startDate: startDate ? new Date(startDate) : undefined,
                endDate: endDate ? new Date(endDate) : undefined,
            });
            this.sendPaginated(res, result, 'System audit logs retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getPlatformSettings(req, res, next) {
        try {
            const settings = await this.adminSvc.getPlatformSettings();
            this.sendSuccess(res, settings, 'Platform configuration settings retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async updatePlatformSettings(req, res, next) {
        try {
            const adminId = req.user.userId;
            const adminName = req.user.name || 'System Admin';
            const updated = await this.adminSvc.updatePlatformSettings(adminId, adminName, req.body);
            this.sendSuccess(res, updated, 'Platform settings updated successfully');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.AdminController = AdminController;
exports.adminController = new AdminController();
//# sourceMappingURL=admin.controller.js.map