"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.riderService = exports.RiderService = void 0;
const mongoose_1 = require("mongoose");
const rider_profile_repository_1 = require("../repositories/rider-profile.repository");
const order_repository_1 = require("../repositories/order.repository");
const user_repository_1 = require("../repositories/user.repository");
const wallet_repository_1 = require("../repositories/wallet.repository");
const redis_service_1 = require("./redis.service");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class RiderService {
    riderRepo;
    orderRepo;
    userRepo;
    walletRepo;
    redis;
    constructor(riderRepo = rider_profile_repository_1.riderProfileRepository, orderRepo = order_repository_1.orderRepository, userRepo = user_repository_1.userRepository, walletRepo = wallet_repository_1.walletRepository, redis = redis_service_1.redisService) {
        this.riderRepo = riderRepo;
        this.orderRepo = orderRepo;
        this.userRepo = userRepo;
        this.walletRepo = walletRepo;
        this.redis = redis;
    }
    async getProfile(userId) {
        let profile = await this.riderRepo.findByUserId(userId);
        if (!profile) {
            profile = await this.riderRepo.create({
                userId: new mongoose_1.Types.ObjectId(userId),
                vehicleType: 'MOTORCYCLE',
                vehiclePlate: 'PENDING',
                currentLocation: {
                    type: 'Point',
                    coordinates: [0, 0],
                },
            });
        }
        return profile;
    }
    async updateLocation(userId, longitude, latitude) {
        await this.redis.updateRiderLocation(userId, longitude, latitude);
        const profile = await this.riderRepo.updateLocation(userId, longitude, latitude);
        if (!profile) {
            throw api_error_1.ApiError.internal('Failed to update rider location');
        }
        return profile;
    }
    async toggleAvailability(userId, userRole) {
        const profile = await this.riderRepo.findByUserId(userId);
        if (!profile) {
            throw api_error_1.ApiError.notFound('Rider profile not found');
        }
        // If attempting to go available, ensure KYC document verification is approved
        if (!profile.isAvailable && userRole !== 'ADMIN') {
            const user = await this.userRepo.findById(userId);
            if (!user || !user.isVerified) {
                throw api_error_1.ApiError.forbidden('Your rider account is pending document verification review. Please upload your government ID and driver credentials for approval before accepting deliveries.');
            }
        }
        profile.isAvailable = !profile.isAvailable;
        await profile.save();
        return profile.isAvailable;
    }
    async getAvailableDeliveries() {
        return this.orderRepo.find({
            orderStatus: { $in: [types_1.OrderStatus.CONFIRMED, types_1.OrderStatus.PREPARING, types_1.OrderStatus.READY_FOR_PICKUP] },
            riderId: { $exists: false },
        });
    }
    async getRiderEarningsSummary(userId) {
        const [profile, wallet, metrics, recentTripsResult] = await Promise.all([
            this.getProfile(userId),
            this.walletRepo.findByUserId(userId),
            this.orderRepo.getRiderEarningsMetrics(userId),
            this.orderRepo.findPaginatedRiderTrips(userId, 1, 5),
        ]);
        const todayEarnings = (metrics.today?.deliveryFees || 0) + (metrics.today?.tips || 0);
        const thisWeekEarnings = (metrics.week?.deliveryFees || 0) + (metrics.week?.tips || 0);
        const recentTrips = recentTripsResult.data.map((order) => ({
            orderId: order._id.toString(),
            orderNumber: order.orderNumber,
            restaurantName: order.restaurantId?.name || 'Restaurant',
            restaurantAddress: order.restaurantId?.address?.street || '',
            deliveryAddress: order.deliveryAddress?.street || '',
            deliveryFee: order.deliveryFee || 0,
            tip: order.tip || 0,
            totalEarned: (order.deliveryFee || 0) + (order.tip || 0),
            deliveredAt: order.updatedAt,
        }));
        return {
            walletBalance: wallet?.balance || 0,
            todayEarnings,
            todayDeliveries: metrics.today?.deliveries || 0,
            thisWeekEarnings,
            thisWeekDeliveries: metrics.week?.deliveries || 0,
            totalDeliveries: metrics.allTime?.deliveries || profile.totalDeliveries || 0,
            rating: profile.rating || 5.0,
            ratingCount: profile.ratingCount || 0,
            recentTrips,
        };
    }
    async getRiderTripHistory(userId, page = 1, limit = 20) {
        return this.orderRepo.findPaginatedRiderTrips(userId, page, limit);
    }
}
exports.RiderService = RiderService;
exports.riderService = new RiderService();
//# sourceMappingURL=rider.service.js.map