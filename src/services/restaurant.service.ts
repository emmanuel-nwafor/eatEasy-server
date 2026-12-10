import { Types } from 'mongoose';
import { RestaurantRepository, restaurantRepository } from '../repositories/restaurant.repository';
import { MenuItemRepository, menuItemRepository } from '../repositories/menu-item.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { RedisService, redisService } from './redis.service';
import {
  IRestaurant,
  IMenuItem,
  IOrder,
  ICreateRestaurantInput,
  ICreateMenuItemInput,
  IUpdateRestaurantInput,
  IUpdateMenuItemInput,
  IRestaurantFilterQuery,
  IPaginatedResult,
  IVendorAnalytics,
  OrderStatus,
  UserRole,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IRestaurantService {
  getRestaurants(filter: IRestaurantFilterQuery): Promise<IPaginatedResult<IRestaurant>>;
  getRestaurantWithMenu(id: string): Promise<{ restaurant: IRestaurant; menu: IMenuItem[] }>;
  getMyRestaurant(ownerId: string): Promise<IRestaurant>;
  createRestaurant(ownerId: string, input: ICreateRestaurantInput): Promise<IRestaurant>;
  updateRestaurant(restaurantId: string, userId: string, userRole: string, input: IUpdateRestaurantInput): Promise<IRestaurant>;
  addMenuItem(restaurantId: string, userId: string, userRole: string, input: ICreateMenuItemInput): Promise<IMenuItem>;
  updateMenuItem(restaurantId: string, menuItemId: string, userId: string, userRole: string, input: IUpdateMenuItemInput): Promise<IMenuItem>;
  toggleMenuItemAvailability(restaurantId: string, menuItemId: string, userId: string, userRole: string): Promise<IMenuItem>;
  deleteMenuItem(restaurantId: string, menuItemId: string, userId: string, userRole: string): Promise<void>;
  toggleOpenStatus(restaurantId: string, userId: string, userRole: string): Promise<boolean>;
  getVendorOrders(restaurantId: string, userId: string, userRole: string, status?: OrderStatus, page?: number, limit?: number): Promise<IPaginatedResult<IOrder>>;
  getVendorAnalytics(restaurantId: string, userId: string, userRole: string, period?: string, customStart?: string, customEnd?: string): Promise<IVendorAnalytics>;
  getPopularDishes(limit?: number): Promise<any[]>;
  getJustForYouDishes(limit?: number): Promise<any[]>;
  getCategories(): Promise<{ name: string; count: number; imageUrl?: string }[]>;
  getMenuItemById(itemId: string): Promise<any>;
}

export class RestaurantService implements IRestaurantService {
  constructor(
    private readonly restaurantRepo: RestaurantRepository = restaurantRepository,
    private readonly menuItemRepo: MenuItemRepository = menuItemRepository,
    private readonly userRepo: UserRepository = userRepository,
    private readonly orderRepo: OrderRepository = orderRepository,
    private readonly cache: RedisService = redisService
  ) {}

  public async getRestaurants(filter: IRestaurantFilterQuery): Promise<IPaginatedResult<IRestaurant>> {
    const page = filter.page || 1;
    const limit = filter.limit || 20;
    const cacheKey = `restaurants:list:${filter.search || 'all'}:${filter.cuisine || 'all'}:${page}:${limit}`;

    const cached = await this.cache.getJson<IPaginatedResult<IRestaurant>>(cacheKey);
    if (cached) return cached;

    const result = await this.restaurantRepo.searchRestaurants(filter);
    await this.cache.setJson(cacheKey, result, 60);

    return result;
  }

  public async getRestaurantWithMenu(id: string): Promise<{ restaurant: IRestaurant; menu: IMenuItem[] }> {
    const restaurant = await this.restaurantRepo.findById(id);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    const menu = await this.menuItemRepo.findByRestaurantId(id, true);

    return { restaurant, menu };
  }

  public async getMyRestaurant(ownerId: string): Promise<IRestaurant> {
    const restaurant = await this.restaurantRepo.findByOwnerId(ownerId);
    if (!restaurant) {
      throw ApiError.notFound('No restaurant found associated with this account');
    }
    return restaurant;
  }

  public async createRestaurant(ownerId: string, input: ICreateRestaurantInput): Promise<IRestaurant> {
    const existing = await this.restaurantRepo.findByOwnerId(ownerId);
    if (existing) {
      throw ApiError.badRequest('You have already registered a restaurant for this account');
    }

    const restaurant = await this.restaurantRepo.create({
      ...input,
      ownerId: ownerId as any,
    } as any);

    return restaurant;
  }

  public async updateRestaurant(
    restaurantId: string,
    userId: string,
    userRole: string,
    input: IUpdateRestaurantInput
  ): Promise<IRestaurant> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('You do not have permission to update this restaurant');
    }

    const updated = await this.restaurantRepo.updateById(restaurantId, { $set: input });
    if (!updated) {
      throw ApiError.internal('Failed to update restaurant');
    }

    return updated;
  }

  public async addMenuItem(
    restaurantId: string,
    userId: string,
    userRole: string,
    input: ICreateMenuItemInput
  ): Promise<IMenuItem> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('You do not have permission to manage this restaurant menu');
    }

    return this.menuItemRepo.create({
      ...input,
      restaurantId: restaurantId as any,
    } as any);
  }

  public async updateMenuItem(
    restaurantId: string,
    menuItemId: string,
    userId: string,
    userRole: string,
    input: IUpdateMenuItemInput
  ): Promise<IMenuItem> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('You do not have permission to manage this restaurant menu');
    }

    const menuItem = await this.menuItemRepo.findByIdAndRestaurantId(menuItemId, restaurantId);
    if (!menuItem) {
      throw ApiError.notFound('Menu item not found in this restaurant');
    }

    const updated = await this.menuItemRepo.updateById(menuItemId, { $set: input });
    if (!updated) {
      throw ApiError.internal('Failed to update menu item');
    }

    return updated;
  }

  public async toggleMenuItemAvailability(
    restaurantId: string,
    menuItemId: string,
    userId: string,
    userRole: string
  ): Promise<IMenuItem> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('You do not have permission to manage this restaurant menu');
    }

    const menuItem = await this.menuItemRepo.findByIdAndRestaurantId(menuItemId, restaurantId);
    if (!menuItem) {
      throw ApiError.notFound('Menu item not found in this restaurant');
    }

    menuItem.isAvailable = !menuItem.isAvailable;
    await menuItem.save();

    return menuItem;
  }

  public async deleteMenuItem(
    restaurantId: string,
    menuItemId: string,
    userId: string,
    userRole: string
  ): Promise<void> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('You do not have permission to manage this restaurant menu');
    }

    const menuItem = await this.menuItemRepo.findByIdAndRestaurantId(menuItemId, restaurantId);
    if (!menuItem) {
      throw ApiError.notFound('Menu item not found in this restaurant');
    }

    await this.menuItemRepo.deleteById(menuItemId);
  }

  public async toggleOpenStatus(restaurantId: string, userId: string, userRole: string): Promise<boolean> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('Permission denied');
    }

    // Verify KYC verification status before restaurant can open for business
    if (!restaurant.isOpen && userRole !== UserRole.ADMIN) {
      const owner = await this.userRepo.findById(userId);
      if (!owner || !owner.isVerified) {
        throw ApiError.forbidden(
          'Your restaurant is pending document verification review. Please upload required government ID and business credentials for approval before opening.'
        );
      }
    }

    restaurant.isOpen = !restaurant.isOpen;
    await restaurant.save();

    return restaurant.isOpen;
  }

  public async getVendorOrders(
    restaurantId: string,
    userId: string,
    userRole: string,
    status?: OrderStatus,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IOrder>> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('You do not have permission to view orders for this restaurant');
    }

    const filter: any = { restaurantId: new Types.ObjectId(restaurantId) };
    if (status) {
      filter.orderStatus = status;
    }

    return this.orderRepo.findPaginatedOrders(filter, page, limit);
  }

  public async getVendorAnalytics(
    restaurantId: string,
    userId: string,
    userRole: string,
    period = 'week',
    customStart?: string,
    customEnd?: string
  ): Promise<IVendorAnalytics> {
    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    if (restaurant.ownerId.toString() !== userId && userRole !== UserRole.ADMIN) {
      throw ApiError.forbidden('You do not have permission to view analytics for this restaurant');
    }

    const now = new Date();
    let startDate: Date;
    let endDate: Date = now;

    if (customStart && customEnd) {
      startDate = new Date(customStart);
      endDate = new Date(customEnd);
    } else if (period === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (period === 'month') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 30);
    } else if (period === 'year') {
      startDate = new Date(now);
      startDate.setFullYear(now.getFullYear() - 1);
    } else {
      // Default: last 7 days
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
    }

    const [aggResult, topDishes, timeSeries] = await Promise.all([
      this.orderRepo.getVendorOrdersAggregation(restaurantId, startDate, endDate),
      this.orderRepo.getVendorTopDishes(restaurantId, 5),
      this.orderRepo.getVendorTimeSeriesSales(restaurantId, startDate, endDate),
    ]);

    const statusBreakdown: Record<string, number> = {};
    let totalOrders = 0;
    let completedOrders = 0;
    let cancelledOrders = 0;
    let inProgressOrders = 0;

    for (const item of aggResult.statusGroups) {
      const count = item.count || 0;
      statusBreakdown[item._id] = count;
      totalOrders += count;

      if (item._id === OrderStatus.DELIVERED) {
        completedOrders = count;
      } else if (item._id === OrderStatus.CANCELLED) {
        cancelledOrders = count;
      } else if (
        item._id === OrderStatus.PREPARING ||
        item._id === OrderStatus.CONFIRMED ||
        item._id === OrderStatus.READY_FOR_PICKUP ||
        item._id === OrderStatus.OUT_FOR_DELIVERY
      ) {
        inProgressOrders += count;
      }
    }

    const grossRevenue = aggResult.totals.totalGross || 0; // in Kobo
    const platformCommissionPaid = Math.round(grossRevenue * 0.15); // 15% platform commission
    const netEarnings = Math.max(0, grossRevenue - platformCommissionPaid);
    const averageOrderValue = completedOrders > 0 ? Math.round(grossRevenue / completedOrders) : 0;
    const averagePrepTimeMinutes = aggResult.totals.avgPrepDurationMs
      ? Math.round(aggResult.totals.avgPrepDurationMs / 60000)
      : 0;

    const formattedTopDishes = topDishes.map((d: any) => ({
      menuItemId: d._id ? d._id.toString() : '',
      name: d.name || 'Dish',
      quantitySold: d.quantitySold || 0,
      totalRevenue: d.totalRevenue || 0,
    }));

    const formattedTimeSeries = timeSeries.map((t: any) => ({
      date: t._id,
      revenue: t.revenue || 0,
      orderCount: t.orderCount || 0,
    }));

    return {
      period,
      startDate,
      endDate,
      totalOrders,
      completedOrders,
      cancelledOrders,
      inProgressOrders,
      grossRevenue,
      netEarnings,
      platformCommissionPaid,
      averageOrderValue,
      averagePrepTimeMinutes,
      topSellingDishes: formattedTopDishes,
      salesTimeSeries: formattedTimeSeries,
      statusBreakdown,
    };
  }

  public async getPopularDishes(limit = 20): Promise<any[]> {
    const cacheKey = `dishes:popular:${limit}`;
    const cached = await this.cache.getJson<any[]>(cacheKey);
    if (cached) return cached;

    const items = await this.menuItemRepo.findPopular(limit);
    await this.cache.setJson(cacheKey, items, 120);
    return items;
  }

  public async getJustForYouDishes(limit = 10): Promise<any[]> {
    const cacheKey = `dishes:just-for-you:${limit}`;
    const cached = await this.cache.getJson<any[]>(cacheKey);
    if (cached) return cached;

    const items = await this.menuItemRepo.findJustForYou(limit);
    await this.cache.setJson(cacheKey, items, 120);
    return items;
  }

  public async getCategories(): Promise<{ name: string; count: number; imageUrl?: string }[]> {
    const cacheKey = `dishes:categories`;
    const cached = await this.cache.getJson<any[]>(cacheKey);
    if (cached) return cached;

    const categories = await this.menuItemRepo.getCategoriesWithCounts();
    await this.cache.setJson(cacheKey, categories, 300);
    return categories;
  }

  public async getMenuItemById(itemId: string): Promise<any> {
    const item = await this.menuItemRepo.findByIdWithRestaurant(itemId);
    if (!item) {
      throw ApiError.notFound('Menu item not found');
    }
    return item;
  }
}

export const restaurantService = new RestaurantService();
