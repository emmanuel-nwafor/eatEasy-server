"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.restaurantController = exports.RestaurantController = exports.updateMenuItemSchema = exports.createMenuItemSchema = exports.updateRestaurantSchema = exports.createRestaurantSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const restaurant_service_1 = require("../services/restaurant.service");
exports.createRestaurantSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, 'Name is required'),
    description: zod_1.z.string().optional(),
    logo: zod_1.z.string().optional(),
    banner: zod_1.z.string().optional(),
    cuisines: zod_1.z.array(zod_1.z.string()).default([]),
    address: zod_1.z.object({
        street: zod_1.z.string(),
        city: zod_1.z.string(),
        state: zod_1.z.string(),
        postalCode: zod_1.z.string().optional(),
        location: zod_1.z
            .object({
            type: zod_1.z.literal('Point').default('Point'),
            coordinates: zod_1.z.tuple([zod_1.z.number(), zod_1.z.number()]),
        })
            .optional(),
    }),
    openingHours: zod_1.z
        .object({
        open: zod_1.z.string().default('08:00'),
        close: zod_1.z.string().default('22:00'),
    })
        .optional(),
    deliveryFee: zod_1.z.number().default(70000), // ₦700 in Kobo
    minimumOrder: zod_1.z.number().default(150000), // ₦1,500 in Kobo
    estimatedDeliveryTimeMin: zod_1.z.number().default(30),
});
exports.updateRestaurantSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).optional(),
    description: zod_1.z.string().optional(),
    logo: zod_1.z.string().optional(),
    banner: zod_1.z.string().optional(),
    cuisines: zod_1.z.array(zod_1.z.string()).optional(),
    address: zod_1.z
        .object({
        street: zod_1.z.string(),
        city: zod_1.z.string(),
        state: zod_1.z.string(),
        postalCode: zod_1.z.string().optional(),
        location: zod_1.z
            .object({
            type: zod_1.z.literal('Point').default('Point'),
            coordinates: zod_1.z.tuple([zod_1.z.number(), zod_1.z.number()]),
        })
            .optional(),
    })
        .optional(),
    openingHours: zod_1.z
        .object({
        open: zod_1.z.string(),
        close: zod_1.z.string(),
    })
        .optional(),
    deliveryFee: zod_1.z.number().optional(),
    minimumOrder: zod_1.z.number().optional(),
    estimatedDeliveryTimeMin: zod_1.z.number().optional(),
    isOpen: zod_1.z.boolean().optional(),
});
exports.createMenuItemSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, 'Name is required'),
    description: zod_1.z.string().optional(),
    price: zod_1.z.number().positive('Price must be greater than 0'),
    image: zod_1.z.string().optional(),
    category: zod_1.z.string().min(1, 'Category is required'),
    preparationTimeMin: zod_1.z.number().default(15),
    tags: zod_1.z.array(zod_1.z.string()).default([]),
});
exports.updateMenuItemSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).optional(),
    description: zod_1.z.string().optional(),
    price: zod_1.z.number().positive().optional(),
    image: zod_1.z.string().optional(),
    category: zod_1.z.string().optional(),
    preparationTimeMin: zod_1.z.number().optional(),
    tags: zod_1.z.array(zod_1.z.string()).optional(),
    isAvailable: zod_1.z.boolean().optional(),
});
class RestaurantController extends base_controller_1.BaseController {
    restaurantSvc;
    constructor(restaurantSvc = restaurant_service_1.restaurantService) {
        super();
        this.restaurantSvc = restaurantSvc;
        this.getAllRestaurants = this.getAllRestaurants.bind(this);
        this.getRestaurantById = this.getRestaurantById.bind(this);
        this.getMyRestaurant = this.getMyRestaurant.bind(this);
        this.createRestaurant = this.createRestaurant.bind(this);
        this.updateRestaurant = this.updateRestaurant.bind(this);
        this.addMenuItem = this.addMenuItem.bind(this);
        this.updateMenuItem = this.updateMenuItem.bind(this);
        this.toggleMenuItemAvailability = this.toggleMenuItemAvailability.bind(this);
        this.deleteMenuItem = this.deleteMenuItem.bind(this);
        this.toggleOpenStatus = this.toggleOpenStatus.bind(this);
        this.getVendorOrders = this.getVendorOrders.bind(this);
        this.getVendorAnalytics = this.getVendorAnalytics.bind(this);
    }
    async getAllRestaurants(req, res, next) {
        try {
            const { search, cuisine, page = '1', limit = '20' } = req.query;
            const pageNum = parseInt(page, 10);
            const limitNum = parseInt(limit, 10);
            const result = await this.restaurantSvc.getRestaurants({
                search: search,
                cuisine: cuisine,
                page: pageNum,
                limit: limitNum,
            });
            this.sendPaginated(res, result, 'Restaurants retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getRestaurantById(req, res, next) {
        try {
            const id = req.params.id;
            const result = await this.restaurantSvc.getRestaurantWithMenu(id);
            this.sendSuccess(res, result, 'Restaurant details retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getMyRestaurant(req, res, next) {
        try {
            const ownerId = req.user.userId;
            const restaurant = await this.restaurantSvc.getMyRestaurant(ownerId);
            this.sendSuccess(res, restaurant, 'My restaurant profile retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async createRestaurant(req, res, next) {
        try {
            const ownerId = req.user.userId;
            const restaurant = await this.restaurantSvc.createRestaurant(ownerId, req.body);
            this.sendCreated(res, restaurant, 'Restaurant registered successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async updateRestaurant(req, res, next) {
        try {
            const restaurantId = req.params.id;
            const user = req.user;
            const restaurant = await this.restaurantSvc.updateRestaurant(restaurantId, user.userId, user.role, req.body);
            this.sendSuccess(res, restaurant, 'Restaurant updated successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async addMenuItem(req, res, next) {
        try {
            const restaurantId = req.params.id;
            const user = req.user;
            const item = await this.restaurantSvc.addMenuItem(restaurantId, user.userId, user.role, req.body);
            this.sendCreated(res, item, 'Menu item added successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async updateMenuItem(req, res, next) {
        try {
            const { id: restaurantId, itemId } = req.params;
            const user = req.user;
            const item = await this.restaurantSvc.updateMenuItem(restaurantId, itemId, user.userId, user.role, req.body);
            this.sendSuccess(res, item, 'Menu item updated successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async toggleMenuItemAvailability(req, res, next) {
        try {
            const { id: restaurantId, itemId } = req.params;
            const user = req.user;
            const item = await this.restaurantSvc.toggleMenuItemAvailability(restaurantId, itemId, user.userId, user.role);
            this.sendSuccess(res, item, `Menu item is now ${item.isAvailable ? 'available' : 'sold out'}`);
        }
        catch (error) {
            next(error);
        }
    }
    async deleteMenuItem(req, res, next) {
        try {
            const { id: restaurantId, itemId } = req.params;
            const user = req.user;
            await this.restaurantSvc.deleteMenuItem(restaurantId, itemId, user.userId, user.role);
            this.sendSuccess(res, null, 'Menu item deleted successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async toggleOpenStatus(req, res, next) {
        try {
            const restaurantId = req.params.id;
            const user = req.user;
            const isOpen = await this.restaurantSvc.toggleOpenStatus(restaurantId, user.userId, user.role);
            this.sendSuccess(res, { isOpen }, `Restaurant is now ${isOpen ? 'Open' : 'Closed'}`);
        }
        catch (error) {
            next(error);
        }
    }
    async getVendorOrders(req, res, next) {
        try {
            const restaurantId = req.params.id;
            const user = req.user;
            const { status, page = '1', limit = '20' } = req.query;
            const pageNum = parseInt(page, 10);
            const limitNum = parseInt(limit, 10);
            const result = await this.restaurantSvc.getVendorOrders(restaurantId, user.userId, user.role, status, pageNum, limitNum);
            this.sendPaginated(res, result, 'Vendor orders retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getVendorAnalytics(req, res, next) {
        try {
            const restaurantId = req.params.id;
            const user = req.user;
            const { period, startDate, endDate } = req.query;
            const analytics = await this.restaurantSvc.getVendorAnalytics(restaurantId, user.userId, user.role, period, startDate, endDate);
            this.sendSuccess(res, analytics, 'Vendor analytics generated successfully');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.RestaurantController = RestaurantController;
exports.restaurantController = new RestaurantController();
//# sourceMappingURL=restaurant.controller.js.map