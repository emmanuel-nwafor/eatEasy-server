import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { OrderService, orderService } from '../services/order.service';
import { restaurantRepository, RestaurantRepository } from '../repositories/restaurant.repository';
import { OrderStatus, PaymentMethod, UserRole } from '../types';

export const createOrderSchema = z.object({
  restaurantId: z.string().min(1, 'Restaurant ID is required'),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1, 'Menu Item ID is required'),
        quantity: z.number().int().positive('Quantity must be at least 1'),
        specialInstructions: z.string().optional(),
        size: z.string().optional(),
        topUps: z.array(z.string()).optional(),
        includeEssentials: z.boolean().optional(),
        imageUrl: z.string().optional(),
        price: z.number().optional(),
        name: z.string().optional(),
      })
    )
    .min(1, 'Must include at least 1 item'),
  deliveryAddress: z.object({
    street: z.string().min(1, 'Street is required'),
    city: z.string().default('Enugu'),
    state: z.string().default('Enugu'),
    postalCode: z.string().optional(),
    contactPhone: z.string().optional(),
  }),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.WALLET),
  customerNotes: z.string().optional(),
  tip: z.number().nonnegative().optional(),
  packagingFee: z.number().nonnegative().optional(),
  isScheduled: z.boolean().default(false),
  scheduledDeliveryTime: z.string().optional(),
  isGift: z.boolean().default(false),
  giftDetails: z
    .object({
      recipientName: z.string().min(1, 'Recipient name is required for gifts'),
      recipientPhone: z.string().min(1, 'Recipient phone is required for gifts'),
      giftMessage: z.string().optional(),
      isSurprise: z.boolean().optional(),
      senderDisplayName: z.string().optional(),
    })
    .optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  note: z.string().optional(),
});

export class OrderController extends BaseController {
  constructor(private readonly orderSvc: OrderService = orderService) {
    super();
    this.placeOrder = this.placeOrder.bind(this);
    this.getOrders = this.getOrders.bind(this);
    this.getOrderById = this.getOrderById.bind(this);
    this.updateStatus = this.updateStatus.bind(this);
    this.assignRider = this.assignRider.bind(this);
  }

  public async placeOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const customerId = req.user!.userId;
      const order = await this.orderSvc.createOrder({
        customerId,
        ...req.body,
      });

      this.sendCreated(res, order, 'Order placed successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 20;

      let filter: any = {};
      if (user.role === UserRole.CUSTOMER) {
        filter.customerId = user.userId;
      } else if (user.role === UserRole.RESTAURANT) {
        const ownedRestaurant = await restaurantRepository.findByOwnerId(user.userId);
        if (!ownedRestaurant) {
          this.sendPaginated(
            res,
            { data: [], pagination: { page: 1, limit, total: 0, totalPages: 0 } },
            'No restaurant associated with this account'
          );
          return;
        }
        filter.restaurantId = ownedRestaurant._id;
      } else if (user.role === UserRole.RIDER) {
        filter.riderId = user.userId;
      }

      const result = await this.orderSvc.getOrders(filter, page, limit);
      this.sendPaginated(res, result, 'Orders retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const order = await this.orderSvc.getOrderById(id, user.userId, user.role);
      this.sendSuccess(res, order, 'Order details retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { status, note } = req.body;
      const user = req.user!;

      const updated = await this.orderSvc.updateOrderStatus({
        orderId: id,
        newStatus: status,
        actorId: user.userId,
        actorRole: user.role,
        note,
      });

      this.sendSuccess(res, updated, 'Order status updated');
    } catch (error) {
      next(error);
    }
  }

  public async assignRider(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { riderId } = req.body;

      const updated = await this.orderSvc.assignRider(id, riderId || req.user!.userId);
      this.sendSuccess(res, updated, 'Rider assigned to order');
    } catch (error) {
      next(error);
    }
  }
}

export const orderController = new OrderController();
