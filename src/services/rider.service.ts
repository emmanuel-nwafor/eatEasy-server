import { Types } from 'mongoose';
import { RiderProfileRepository, riderProfileRepository } from '../repositories/rider-profile.repository';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { WalletRepository, walletRepository } from '../repositories/wallet.repository';
import { RedisService, redisService } from './redis.service';
import {
  IRiderProfile,
  IOrder,
  OrderStatus,
  IRiderEarningsSummary,
  IRiderTripItem,
  IPaginatedResult,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IRiderService {
  getProfile(userId: string): Promise<IRiderProfile>;
  updateLocation(userId: string, longitude: number, latitude: number): Promise<IRiderProfile>;
  toggleAvailability(userId: string, userRole?: string): Promise<boolean>;
  getAvailableDeliveries(): Promise<IOrder[]>;
  getRiderEarningsSummary(userId: string): Promise<IRiderEarningsSummary>;
  getRiderTripHistory(userId: string, page?: number, limit?: number): Promise<IPaginatedResult<IOrder>>;
}

export class RiderService implements IRiderService {
  constructor(
    private readonly riderRepo: RiderProfileRepository = riderProfileRepository,
    private readonly orderRepo: OrderRepository = orderRepository,
    private readonly userRepo: UserRepository = userRepository,
    private readonly walletRepo: WalletRepository = walletRepository,
    private readonly redis: RedisService = redisService
  ) {}

  public async getProfile(userId: string): Promise<IRiderProfile> {
    let profile = await this.riderRepo.findByUserId(userId);
    if (!profile) {
      profile = await this.riderRepo.create({
        userId: new Types.ObjectId(userId),
        vehicleType: 'MOTORCYCLE',
        vehiclePlate: 'PENDING',
        currentLocation: {
          type: 'Point',
          coordinates: [0, 0],
        },
      } as any);
    }
    return profile;
  }

  public async updateLocation(userId: string, longitude: number, latitude: number): Promise<IRiderProfile> {
    await this.redis.updateRiderLocation(userId, longitude, latitude);
    const profile = await this.riderRepo.updateLocation(userId, longitude, latitude);
    if (!profile) {
      throw ApiError.internal('Failed to update rider location');
    }
    return profile;
  }

  public async toggleAvailability(userId: string, userRole?: string): Promise<boolean> {
    const profile = await this.riderRepo.findByUserId(userId);
    if (!profile) {
      throw ApiError.notFound('Rider profile not found');
    }

    // If attempting to go available, ensure KYC document verification is approved
    if (!profile.isAvailable && userRole !== 'ADMIN') {
      const user = await this.userRepo.findById(userId);
      if (!user || !user.isVerified) {
        throw ApiError.forbidden(
          'Your rider account is pending document verification review. Please upload your government ID and driver credentials for approval before accepting deliveries.'
        );
      }
    }

    profile.isAvailable = !profile.isAvailable;
    await profile.save();

    return profile.isAvailable;
  }

  public async getAvailableDeliveries(): Promise<IOrder[]> {
    return this.orderRepo.find({
      orderStatus: { $in: [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY_FOR_PICKUP] },
      riderId: { $exists: false },
    } as any);
  }

  public async getRiderEarningsSummary(userId: string): Promise<IRiderEarningsSummary> {
    const [profile, wallet, metrics, recentTripsResult] = await Promise.all([
      this.getProfile(userId),
      this.walletRepo.findByUserId(userId),
      this.orderRepo.getRiderEarningsMetrics(userId),
      this.orderRepo.findPaginatedRiderTrips(userId, 1, 5),
    ]);

    const todayEarnings = (metrics.today?.deliveryFees || 0) + (metrics.today?.tips || 0);
    const thisWeekEarnings = (metrics.week?.deliveryFees || 0) + (metrics.week?.tips || 0);

    const recentTrips: IRiderTripItem[] = recentTripsResult.data.map((order: any) => ({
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

  public async getRiderTripHistory(
    userId: string,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IOrder>> {
    return this.orderRepo.findPaginatedRiderTrips(userId, page, limit);
  }
}

export const riderService = new RiderService();
