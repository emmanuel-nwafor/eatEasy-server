import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { RestaurantService, restaurantService } from '../services/restaurant.service';
import { OrderStatus } from '../types';

export const createRestaurantSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  description: z.string().optional(),
  logo: z.string().optional(),
  banner: z.string().optional(),
  cuisines: z.array(z.string()).default([]),
  address: z.object({
    street: z.string(),
    city: z.string(),
    state: z.string(),
    postalCode: z.string().optional(),
    location: z
      .object({
        type: z.literal('Point').default('Point'),
        coordinates: z.tuple([z.number(), z.number()]),
      })
      .optional(),
  }),
  openingHours: z
    .object({
      open: z.string().default('08:00'),
      close: z.string().default('22:00'),
    })
    .optional(),
  deliveryFee: z.number().default(70000), // ₦700 in Kobo
  minimumOrder: z.number().default(150000), // ₦1,500 in Kobo
  estimatedDeliveryTimeMin: z.number().default(30),
});

export const updateRestaurantSchema = z.object({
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
      location: z
        .object({
          type: z.literal('Point').default('Point'),
          coordinates: z.tuple([z.number(), z.number()]),
        })
        .optional(),
    })
    .optional(),
  openingHours: z
    .object({
      open: z.string(),
      close: z.string(),
    })
    .optional(),
  deliveryFee: z.number().optional(),
  minimumOrder: z.number().optional(),
  estimatedDeliveryTimeMin: z.number().optional(),
  isOpen: z.boolean().optional(),
});

export const createMenuItemSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  description: z.string().optional(),
  price: z.number().positive('Price must be greater than 0'),
  originalPrice: z.number().positive().optional(),
  image: z.string().optional(),
  category: z.string().min(1, 'Category is required'),
  preparationTimeMin: z.number().default(15),
  tags: z.array(z.string()).default([]),
  rating: z.number().min(0).max(5).optional(),
  reviewsCount: z.number().optional(),
  isPopular: z.boolean().optional(),
  isJustForYou: z.boolean().optional(),
  sizeVariants: z
    .array(
      z.object({
        name: z.string(),
        servings: z.string().optional(),
        price: z.number(),
      })
    )
    .optional(),
  topUps: z
    .array(
      z.object({
        name: z.string(),
        description: z.string().optional(),
        price: z.number(),
        imageUrl: z.string().optional(),
        category: z.string().optional(),
      })
    )
    .optional(),
});

export const updateMenuItemSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional(),
  price: z.number().positive().optional(),
  originalPrice: z.number().positive().optional(),
  image: z.string().optional(),
  category: z.string().optional(),
  preparationTimeMin: z.number().optional(),
  tags: z.array(z.string()).optional(),
  isAvailable: z.boolean().optional(),
  rating: z.number().min(0).max(5).optional(),
  reviewsCount: z.number().optional(),
  isPopular: z.boolean().optional(),
  isJustForYou: z.boolean().optional(),
  sizeVariants: z
    .array(
      z.object({
        name: z.string(),
        servings: z.string().optional(),
        price: z.number(),
      })
    )
    .optional(),
  topUps: z
    .array(
      z.object({
        name: z.string(),
        description: z.string().optional(),
        price: z.number(),
        imageUrl: z.string().optional(),
        category: z.string().optional(),
      })
    )
    .optional(),
});

export class RestaurantController extends BaseController {
  constructor(private readonly restaurantSvc: RestaurantService = restaurantService) {
    super();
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
    this.getPopularDishes = this.getPopularDishes.bind(this);
    this.getJustForYouDishes = this.getJustForYouDishes.bind(this);
    this.getCategories = this.getCategories.bind(this);
    this.getMenuItemById = this.getMenuItemById.bind(this);
  }

  public async getAllRestaurants(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { search, cuisine, page = '1', limit = '20' } = req.query;
      const pageNum = parseInt(page as string, 10);
      const limitNum = parseInt(limit as string, 10);

      const result = await this.restaurantSvc.getRestaurants({
        search: search as string,
        cuisine: cuisine as string,
        page: pageNum,
        limit: limitNum,
      });

      this.sendPaginated(res, result, 'Restaurants retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getRestaurantById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const result = await this.restaurantSvc.getRestaurantWithMenu(id);
      this.sendSuccess(res, result, 'Restaurant details retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getMyRestaurant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ownerId = req.user!.userId;
      const restaurant = await this.restaurantSvc.getMyRestaurant(ownerId);
      this.sendSuccess(res, restaurant, 'My restaurant profile retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async createRestaurant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ownerId = req.user!.userId;
      const restaurant = await this.restaurantSvc.createRestaurant(ownerId, req.body);
      this.sendCreated(res, restaurant, 'Restaurant registered successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateRestaurant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const restaurantId = req.params.id as string;
      const user = req.user!;
      const restaurant = await this.restaurantSvc.updateRestaurant(restaurantId, user.userId, user.role, req.body);
      this.sendSuccess(res, restaurant, 'Restaurant updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async addMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const restaurantId = req.params.id as string;
      const user = req.user!;
      const item = await this.restaurantSvc.addMenuItem(restaurantId, user.userId, user.role, req.body);
      this.sendCreated(res, item, 'Menu item added successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: restaurantId, itemId } = req.params;
      const user = req.user!;
      const item = await this.restaurantSvc.updateMenuItem(restaurantId as string, itemId as string, user.userId, user.role, req.body);
      this.sendSuccess(res, item, 'Menu item updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async toggleMenuItemAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: restaurantId, itemId } = req.params;
      const user = req.user!;
      const item = await this.restaurantSvc.toggleMenuItemAvailability(restaurantId as string, itemId as string, user.userId, user.role);
      this.sendSuccess(res, item, `Menu item is now ${item.isAvailable ? 'available' : 'sold out'}`);
    } catch (error) {
      next(error);
    }
  }

  public async deleteMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: restaurantId, itemId } = req.params;
      const user = req.user!;
      await this.restaurantSvc.deleteMenuItem(restaurantId as string, itemId as string, user.userId, user.role);
      this.sendSuccess(res, null, 'Menu item deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  public async toggleOpenStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const restaurantId = req.params.id as string;
      const user = req.user!;
      const isOpen = await this.restaurantSvc.toggleOpenStatus(restaurantId, user.userId, user.role);
      this.sendSuccess(res, { isOpen }, `Restaurant is now ${isOpen ? 'Open' : 'Closed'}`);
    } catch (error) {
      next(error);
    }
  }

  public async getVendorOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const restaurantId = req.params.id as string;
      const user = req.user!;
      const { status, page = '1', limit = '20' } = req.query;

      const pageNum = parseInt(page as string, 10);
      const limitNum = parseInt(limit as string, 10);

      const result = await this.restaurantSvc.getVendorOrders(
        restaurantId,
        user.userId,
        user.role,
        status as OrderStatus,
        pageNum,
        limitNum
      );

      this.sendPaginated(res, result, 'Vendor orders retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getVendorAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const restaurantId = req.params.id as string;
      const user = req.user!;
      const { period, startDate, endDate } = req.query;

      const analytics = await this.restaurantSvc.getVendorAnalytics(
        restaurantId,
        user.userId,
        user.role,
        period as string,
        startDate as string,
        endDate as string
      );

      this.sendSuccess(res, analytics, 'Vendor analytics generated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getPopularDishes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 20;
      const dishes = await this.restaurantSvc.getPopularDishes(limit);
      this.sendSuccess(res, dishes, 'Popular dishes retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getJustForYouDishes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 10;
      const dishes = await this.restaurantSvc.getJustForYouDishes(limit);
      this.sendSuccess(res, dishes, 'Just for you dishes retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const categories = await this.restaurantSvc.getCategories();
      this.sendSuccess(res, categories, 'Categories retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getMenuItemById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const itemId = req.params.itemId as string;
      const item = await this.restaurantSvc.getMenuItemById(itemId);
      this.sendSuccess(res, item, 'Menu item retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const restaurantController = new RestaurantController();
