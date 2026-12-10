"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.restaurantService = exports.RestaurantService = void 0;
const mongoose_1 = require("mongoose");
const restaurant_repository_1 = require("../repositories/restaurant.repository");
const menu_item_repository_1 = require("../repositories/menu-item.repository");
const user_repository_1 = require("../repositories/user.repository");
const order_repository_1 = require("../repositories/order.repository");
const redis_service_1 = require("./redis.service");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class RestaurantService {
    restaurantRepo;
    menuItemRepo;
    userRepo;
    orderRepo;
    cache;
    constructor(restaurantRepo = restaurant_repository_1.restaurantRepository, menuItemRepo = menu_item_repository_1.menuItemRepository, userRepo = user_repository_1.userRepository, orderRepo = order_repository_1.orderRepository, cache = redis_service_1.redisService) {
        this.restaurantRepo = restaurantRepo;
        this.menuItemRepo = menuItemRepo;
        this.userRepo = userRepo;
        this.orderRepo = orderRepo;
        this.cache = cache;
    }
    async getRestaurants(filter) {
        const page = filter.page || 1;
        const limit = filter.limit || 20;
        const cacheKey = `restaurants:list:${filter.search || 'all'}:${filter.cuisine || 'all'}:${page}:${limit}`;
        const cached = await this.cache.getJson(cacheKey);
        if (cached)
            return cached;
        const result = await this.restaurantRepo.searchRestaurants(filter);
        await this.cache.setJson(cacheKey, result, 60);
        return result;
    }
    async getRestaurantWithMenu(id) {
        const restaurant = await this.restaurantRepo.findById(id);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        const menu = await this.menuItemRepo.findByRestaurantId(id, true);
        return { restaurant, menu };
    }
    async getMyRestaurant(ownerId) {
        const restaurant = await this.restaurantRepo.findByOwnerId(ownerId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('No restaurant found associated with this account');
        }
        return restaurant;
    }
    async createRestaurant(ownerId, input) {
        const existing = await this.restaurantRepo.findByOwnerId(ownerId);
        if (existing) {
            throw api_error_1.ApiError.badRequest('You have already registered a restaurant for this account');
        }
        const restaurant = await this.restaurantRepo.create({
            ...input,
            ownerId: ownerId,
        });
        return restaurant;
    }
    async updateRestaurant(restaurantId, userId, userRole, input) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('You do not have permission to update this restaurant');
        }
        const updated = await this.restaurantRepo.updateById(restaurantId, { $set: input });
        if (!updated) {
            throw api_error_1.ApiError.internal('Failed to update restaurant');
        }
        return updated;
    }
    async addMenuItem(restaurantId, userId, userRole, input) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('You do not have permission to manage this restaurant menu');
        }
        return this.menuItemRepo.create({
            ...input,
            restaurantId: restaurantId,
        });
    }
    async updateMenuItem(restaurantId, menuItemId, userId, userRole, input) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('You do not have permission to manage this restaurant menu');
        }
        const menuItem = await this.menuItemRepo.findByIdAndRestaurantId(menuItemId, restaurantId);
        if (!menuItem) {
            throw api_error_1.ApiError.notFound('Menu item not found in this restaurant');
        }
        const updated = await this.menuItemRepo.updateById(menuItemId, { $set: input });
        if (!updated) {
            throw api_error_1.ApiError.internal('Failed to update menu item');
        }
        return updated;
    }
    async toggleMenuItemAvailability(restaurantId, menuItemId, userId, userRole) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('You do not have permission to manage this restaurant menu');
        }
        const menuItem = await this.menuItemRepo.findByIdAndRestaurantId(menuItemId, restaurantId);
        if (!menuItem) {
            throw api_error_1.ApiError.notFound('Menu item not found in this restaurant');
        }
        menuItem.isAvailable = !menuItem.isAvailable;
        await menuItem.save();
        return menuItem;
    }
    async deleteMenuItem(restaurantId, menuItemId, userId, userRole) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('You do not have permission to manage this restaurant menu');
        }
        const menuItem = await this.menuItemRepo.findByIdAndRestaurantId(menuItemId, restaurantId);
        if (!menuItem) {
            throw api_error_1.ApiError.notFound('Menu item not found in this restaurant');
        }
        await this.menuItemRepo.deleteById(menuItemId);
    }
    async toggleOpenStatus(restaurantId, userId, userRole) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('Permission denied');
        }
        // Verify KYC verification status before restaurant can open for business
        if (!restaurant.isOpen && userRole !== types_1.UserRole.ADMIN) {
            const owner = await this.userRepo.findById(userId);
            if (!owner || !owner.isVerified) {
                throw api_error_1.ApiError.forbidden('Your restaurant is pending document verification review. Please upload required government ID and business credentials for approval before opening.');
            }
        }
        restaurant.isOpen = !restaurant.isOpen;
        await restaurant.save();
        return restaurant.isOpen;
    }
    async getVendorOrders(restaurantId, userId, userRole, status, page = 1, limit = 20) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('You do not have permission to view orders for this restaurant');
        }
        const filter = { restaurantId: new mongoose_1.Types.ObjectId(restaurantId) };
        if (status) {
            filter.orderStatus = status;
        }
        return this.orderRepo.findPaginatedOrders(filter, page, limit);
    }
    async getVendorAnalytics(restaurantId, userId, userRole, period = 'week', customStart, customEnd) {
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        if (restaurant.ownerId.toString() !== userId && userRole !== types_1.UserRole.ADMIN) {
            throw api_error_1.ApiError.forbidden('You do not have permission to view analytics for this restaurant');
        }
        const now = new Date();
        let startDate;
        let endDate = now;
        if (customStart && customEnd) {
            startDate = new Date(customStart);
            endDate = new Date(customEnd);
        }
        else if (period === 'today') {
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        }
        else if (period === 'month') {
            startDate = new Date(now);
            startDate.setDate(now.getDate() - 30);
        }
        else if (period === 'year') {
            startDate = new Date(now);
            startDate.setFullYear(now.getFullYear() - 1);
        }
        else {
            // Default: last 7 days
            startDate = new Date(now);
            startDate.setDate(now.getDate() - 7);
        }
        const [aggResult, topDishes, timeSeries] = await Promise.all([
            this.orderRepo.getVendorOrdersAggregation(restaurantId, startDate, endDate),
            this.orderRepo.getVendorTopDishes(restaurantId, 5),
            this.orderRepo.getVendorTimeSeriesSales(restaurantId, startDate, endDate),
        ]);
        const statusBreakdown = {};
        let totalOrders = 0;
        let completedOrders = 0;
        let cancelledOrders = 0;
        let inProgressOrders = 0;
        for (const item of aggResult.statusGroups) {
            const count = item.count || 0;
            statusBreakdown[item._id] = count;
            totalOrders += count;
            if (item._id === types_1.OrderStatus.DELIVERED) {
                completedOrders = count;
            }
            else if (item._id === types_1.OrderStatus.CANCELLED) {
                cancelledOrders = count;
            }
            else if (item._id === types_1.OrderStatus.PREPARING ||
                item._id === types_1.OrderStatus.CONFIRMED ||
                item._id === types_1.OrderStatus.READY_FOR_PICKUP ||
                item._id === types_1.OrderStatus.OUT_FOR_DELIVERY) {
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
        const formattedTopDishes = topDishes.map((d) => ({
            menuItemId: d._id ? d._id.toString() : '',
            name: d.name || 'Dish',
            quantitySold: d.quantitySold || 0,
            totalRevenue: d.totalRevenue || 0,
        }));
        const formattedTimeSeries = timeSeries.map((t) => ({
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
}
exports.RestaurantService = RestaurantService;
exports.restaurantService = new RestaurantService();
//# sourceMappingURL=restaurant.service.js.map