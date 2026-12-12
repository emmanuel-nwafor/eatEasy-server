import { Types } from 'mongoose';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { RestaurantRepository, restaurantRepository } from '../repositories/restaurant.repository';
import { MenuItemRepository, menuItemRepository } from '../repositories/menu-item.repository';
import { RiderProfileRepository, riderProfileRepository } from '../repositories/rider-profile.repository';
import { WalletService, walletService } from './wallet.service';
import { RedisService, redisService } from './redis.service';
import { QueueManager, queueManager } from '../queues/queue.manager';
import { PromoService, promoService } from './promo.service';
import { ReferralService, referralService } from './referral.service';
import {
  IOrder,
  IOrderItem,
  ICreateOrderInput,
  IUpdateOrderStatusInput,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  IPaginatedResult,
  QueryFilter,
  UserRole,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IOrderService {
  createOrder(input: ICreateOrderInput): Promise<IOrder>;
  updateOrderStatus(input: IUpdateOrderStatusInput): Promise<IOrder>;
  assignRider(orderId: string, riderId: string): Promise<IOrder>;
  getOrderById(orderId: string, requestingUserId?: string, requestingUserRole?: string): Promise<IOrder>;
  getOrders(filter: QueryFilter<IOrder>, page?: number, limit?: number): Promise<IPaginatedResult<IOrder>>;
}

export class OrderService implements IOrderService {
  constructor(
    private readonly orderRepo: OrderRepository = orderRepository,
    private readonly restaurantRepo: RestaurantRepository = restaurantRepository,
    private readonly menuItemRepo: MenuItemRepository = menuItemRepository,
    private readonly riderRepo: RiderProfileRepository = riderProfileRepository,
    private readonly walletSvc: WalletService = walletService,
    private readonly redisSvc: RedisService = redisService,
    private readonly queues: QueueManager = queueManager,
    private readonly promoSvc: PromoService = promoService,
    private readonly referralSvc: ReferralService = referralService
  ) {}

  public async createOrder(input: ICreateOrderInput): Promise<IOrder> {
    const {
      customerId,
      restaurantId,
      items,
      deliveryAddress,
      paymentMethod,
      customerNotes,
      tip = 0,
      isScheduled = false,
      scheduledDeliveryTime,
      isGift = false,
      giftDetails,
    } = input;

    if (!items || items.length === 0) {
      throw ApiError.badRequest('Order must contain at least one item');
    }

    // Validate Gift details
    if (isGift) {
      if (!giftDetails || !giftDetails.recipientName || !giftDetails.recipientPhone) {
        throw ApiError.badRequest('Gift deliveries require recipient name and phone number');
      }
    }

    // Validate Scheduled delivery time
    let parsedScheduledDate: Date | undefined;
    if (isScheduled) {
      if (!scheduledDeliveryTime) {
        throw ApiError.badRequest('Scheduled delivery time is required for scheduled orders');
      }

      parsedScheduledDate = new Date(scheduledDeliveryTime);
      const minLeadTime = Date.now() + 25 * 60000; // at least 25 minutes in the future

      if (parsedScheduledDate.getTime() < minLeadTime) {
        throw ApiError.badRequest('Scheduled delivery time must be at least 25 minutes in the future');
      }
    }

    const restaurant = await this.restaurantRepo.findById(restaurantId);
    if (!restaurant) {
      throw ApiError.notFound('Restaurant not found');
    }

    // For non-scheduled immediate orders, verify restaurant is open right now
    if (!isScheduled && !restaurant.isOpen) {
      throw ApiError.badRequest('Restaurant is currently closed and not accepting immediate orders');
    }

    // Verify all menu items in DB directly to ensure price integrity
    const itemIds = items.map((i) => i.menuItemId);
    const dbMenuItems = await this.menuItemRepo.findAvailableItemsByIds(itemIds, restaurantId);

    if (dbMenuItems.length !== items.length) {
      throw ApiError.badRequest('One or more selected menu items are unavailable or not offered by this restaurant');
    }

    const dbItemMap = new Map(dbMenuItems.map((item) => [(item._id as any).toString(), item]));

    let itemsTotal = 0;
    const verifiedItems: IOrderItem[] = [];

    for (const item of items) {
      const dbItem = dbItemMap.get(item.menuItemId);
      if (!dbItem) continue;

      const itemPrice = item.price && item.price >= dbItem.price ? item.price : dbItem.price;
      const lineTotal = itemPrice * item.quantity;
      itemsTotal += lineTotal;

      verifiedItems.push({
        menuItemId: dbItem._id as Types.ObjectId,
        name: dbItem.name,
        price: itemPrice,
        quantity: item.quantity,
        specialInstructions: item.specialInstructions,
        size: item.size,
        topUps: item.topUps,
        includeEssentials: item.includeEssentials,
        imageUrl: item.imageUrl || dbItem.image,
      });
    }

    if (itemsTotal < restaurant.minimumOrder) {
      throw ApiError.badRequest(`Order total must meet restaurant minimum of ₦${(restaurant.minimumOrder / 100).toFixed(2)}`);
    }

    // Validate and Apply Promo Code if supplied
    let discountAmount = 0;
    let promoCodeId: Types.ObjectId | undefined;
    let appliedPromoCode: string | undefined;

    if (input.promoCode) {
      const promoResult = await this.promoSvc.validatePromo({
        code: input.promoCode,
        customerId,
        restaurantId,
        itemsTotal,
      });

      if (promoResult.isValid && promoResult.discountAmount > 0) {
        discountAmount = promoResult.discountAmount;
        appliedPromoCode = promoResult.code;
        promoCodeId = promoResult.promoId ? new Types.ObjectId(promoResult.promoId) : undefined;
      }
    }

    const packagingFee = input.packagingFee || 0;
    const deliveryFee = restaurant.deliveryFee || 70000;
    const serviceFee = Math.round(itemsTotal * 0.05);
    const totalAmount = Math.max(0, itemsTotal - discountAmount) + deliveryFee + serviceFee + packagingFee + tip;

    const timestamp = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `EE-${timestamp}-${randomSuffix}`;

    const initialStatus = isScheduled ? OrderStatus.SCHEDULED : OrderStatus.PENDING;
    const initialNote = isScheduled
      ? `Order scheduled for delivery at ${parsedScheduledDate!.toISOString()}`
      : isGift
      ? `Gift order placed for ${giftDetails!.recipientName} (sent to kitchen)`
      : 'Order placed by customer and sent to kitchen';

    const newOrder = await this.orderRepo.create({
      orderNumber,
      customerId: new Types.ObjectId(customerId),
      restaurantId: restaurant._id as any,
      items: verifiedItems,
      itemsTotal,
      deliveryFee,
      serviceFee,
      packagingFee,
      tip,
      discountAmount,
      promoCode: appliedPromoCode,
      promoCodeId,
      totalAmount,
      paymentMethod,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: initialStatus,
      deliveryAddress: deliveryAddress as any,
      customerNotes,
      statusTimeline: [
        {
          status: initialStatus,
          timestamp: new Date(),
          note: initialNote,
        },
      ],
      estimatedDeliveryTime: parsedScheduledDate || new Date(Date.now() + (restaurant.estimatedDeliveryTimeMin || 30) * 60000),
      isScheduled,
      scheduledDeliveryTime: parsedScheduledDate,
      isGift,
      giftDetails,
    } as any);

    // Record promo code redemption usage
    if (promoCodeId) {
      await this.promoSvc.recordPromoUsage(promoCodeId.toString());
    }

    // If paying via wallet, move funds into ESCROW
    if (paymentMethod === PaymentMethod.WALLET) {
      const escrowResult = await this.walletSvc.holdEscrow({
        userId: customerId,
        orderId: newOrder._id as any,
        orderNumber,
        amount: totalAmount,
      });

      newOrder.paymentStatus = PaymentStatus.COMPLETED;
      newOrder.paymentReference = escrowResult.transaction.reference;
      await newOrder.save();
    }

    // Schedule handling:
    if (isScheduled && parsedScheduledDate) {
      const prepWindowMs = (restaurant.estimatedDeliveryTimeMin || 35) * 60000;
      const releaseTimeMs = parsedScheduledDate.getTime() - prepWindowMs;
      const delayMs = Math.max(0, releaseTimeMs - Date.now());

      await this.queues.scheduleOrderRelease(newOrder._id.toString(), delayMs);
    } else {
      // Immediate order: sent to kitchen with a 10-minute acceptance timeout
      await this.queues.scheduleOrderTimeout(newOrder._id.toString(), 600000);

      // Dispatch background push alert to kitchen / restaurant owner
      await this.queues.enqueueNotification({
        userId: restaurant.ownerId.toString(),
        title: isGift ? 'New Gift Order in Kitchen! 🎁' : 'New Order in Kitchen! 🍳',
        body: `Order #${orderNumber} waiting for preparation at ${restaurant.name}`,
        data: { orderId: newOrder._id.toString() },
      });
    }

    return newOrder;
  }

  public async updateOrderStatus(input: IUpdateOrderStatusInput): Promise<IOrder> {
    const { orderId, newStatus, actorId, actorRole, note } = input;

    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    const isCustomer = order.customerId.toString() === actorId;
    const isRider = order.riderId && order.riderId.toString() === actorId;
    const isAdmin = actorRole === UserRole.ADMIN;

    let isRestaurantOwner = false;
    const restaurant = await this.restaurantRepo.findById(order.restaurantId as any);
    if (restaurant && restaurant.ownerId.toString() === actorId) {
      isRestaurantOwner = true;
    }

    if (!isAdmin && !isCustomer && !isRider && !isRestaurantOwner) {
      throw ApiError.forbidden('You are not authorized to update this order');
    }

    // Cancellation: Refund escrow back to customer
    if (newStatus === OrderStatus.CANCELLED) {
      if (order.orderStatus === OrderStatus.DELIVERED) {
        throw ApiError.badRequest('Cannot cancel an order that has already been delivered');
      }

      if (isCustomer && !isAdmin) {
        if (order.orderStatus !== OrderStatus.PENDING && order.orderStatus !== OrderStatus.SCHEDULED) {
          throw ApiError.badRequest(
            'Orders that are already confirmed, being prepared, or out for delivery cannot be cancelled by the customer'
          );
        }
      } else if (isRestaurantOwner && !isAdmin) {
        if (order.orderStatus === OrderStatus.OUT_FOR_DELIVERY) {
          throw ApiError.badRequest('Cannot cancel an order that is already in transit with a rider');
        }
      } else if (isRider && !isAdmin) {
        throw ApiError.forbidden('Riders cannot cancel orders; please request dispatch reassignment');
      }

      order.orderStatus = OrderStatus.CANCELLED;
      order.cancellationReason = note || `Order cancelled by ${actorRole}`;
      order.statusTimeline.push({
        status: OrderStatus.CANCELLED,
        timestamp: new Date(),
        note: note || `Order cancelled by ${actorRole}`,
      });

      // Free rider if one was assigned
      if (order.riderId) {
        await this.riderRepo.clearActiveOrder(order.riderId as any);
      }

      // Refund customer escrow funds if order was paid via wallet
      if (order.paymentMethod === PaymentMethod.WALLET && order.paymentStatus === PaymentStatus.COMPLETED) {
        await this.walletSvc.refundEscrow({
          userId: order.customerId,
          orderId: order._id as any,
          orderNumber: order.orderNumber,
          amount: order.totalAmount,
          reason: `Refund for cancelled order #${order.orderNumber}: ${note || 'Order cancellation'}`,
        });
        order.paymentStatus = PaymentStatus.REFUNDED;
      }

      await order.save();
      return order;
    }

    // Progression role authorizations:
    if (
      newStatus === OrderStatus.CONFIRMED ||
      newStatus === OrderStatus.PREPARING ||
      newStatus === OrderStatus.READY_FOR_PICKUP
    ) {
      if (!isRestaurantOwner && !isAdmin) {
        throw ApiError.forbidden('Only the restaurant or an administrator can update kitchen preparation status');
      }
    } else if (newStatus === OrderStatus.OUT_FOR_DELIVERY || newStatus === OrderStatus.DELIVERED) {
      // The kitchen can hand a ready order to the rider, which starts delivery.
      const isVendorHandover =
        isRestaurantOwner && newStatus === OrderStatus.OUT_FOR_DELIVERY && Boolean(order.riderId);

      if (!isRider && !isAdmin && !isVendorHandover) {
        throw ApiError.forbidden('Only the assigned rider or an administrator can update delivery status');
      }
    } else if (newStatus === OrderStatus.PENDING || newStatus === OrderStatus.SCHEDULED) {
      if (!isAdmin) {
        throw ApiError.forbidden('Only administrators can revert orders to scheduled/pending status');
      }
    }

    order.orderStatus = newStatus;
    order.statusTimeline.push({
      status: newStatus,
      timestamp: new Date(),
      note: note || `Status updated to ${newStatus}`,
    });

    // Flow Step: When kitchen finishes preparing (READY_FOR_PICKUP), assign to nearest driver
    if (newStatus === OrderStatus.READY_FOR_PICKUP && !order.riderId) {
      await this.autoAssignNearestDriver(order);
    }

    // Flow Step: When order is DELIVERED, settle escrow between Customer, Vendor, and Rider
    if (newStatus === OrderStatus.DELIVERED) {
      const restaurant = await this.restaurantRepo.findById(order.restaurantId as any);
      if (restaurant && order.paymentStatus === PaymentStatus.COMPLETED) {
        const platformCommission = Math.round(order.itemsTotal * 0.15); // 15% platform commission

        await this.walletSvc.settleOrderEscrow({
          orderId: order._id as any,
          orderNumber: order.orderNumber,
          customerId: order.customerId,
          vendorUserId: restaurant.ownerId,
          riderUserId: order.riderId,
          itemsTotal: order.itemsTotal,
          deliveryFee: order.deliveryFee,
          tip: order.tip || 0,
          platformCommission,
        });
      }

      // Free rider profile after delivery completion
      if (order.riderId) {
        await this.riderRepo.clearActiveOrder(order.riderId as any);
      }

      // Check and process referral qualification for referee customer
      try {
        await this.referralSvc.checkAndProcessOrderReferral(
          order.customerId.toString(),
          order._id.toString()
        );
      } catch (err: any) {
        console.warn('[Referral Processing Notice]:', err?.message);
      }
    }

    await order.save();

    await this.queues.enqueueNotification({
      userId: order.customerId.toString(),
      title: order.isGift ? `Gift Order #${order.orderNumber} Update 🎁` : `Order #${order.orderNumber} Update`,
      body: `Status: ${newStatus.replace(/_/g, ' ')}`,
      data: { orderId: order._id.toString(), status: newStatus },
    });

    return order;
  }

  public async assignRider(orderId: string, riderId: string): Promise<IOrder> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    order.riderId = new Types.ObjectId(riderId);
    order.orderStatus = OrderStatus.OUT_FOR_DELIVERY;
    order.statusTimeline.push({
      status: OrderStatus.OUT_FOR_DELIVERY,
      timestamp: new Date(),
      note: `Rider assigned (${riderId}) and dispatched for pickup`,
    });

    await this.riderRepo.assignActiveOrder(riderId, order._id as any);
    await order.save();

    await this.queues.enqueueNotification({
      userId: order.customerId.toString(),
      title: 'Rider Dispatched! 🛵',
      body: order.isGift
        ? `Your gift order #${order.orderNumber} is on the way to ${order.giftDetails?.recipientName}!`
        : `Your order #${order.orderNumber} is on the way!`,
      data: { orderId: order._id.toString(), riderId },
    });

    return order;
  }

  /**
   * Automatic dispatch: Finds nearest available driver from Redis Geospatial index or DB proximity
   */
  private async autoAssignNearestDriver(order: IOrder): Promise<void> {
    const restaurant = await this.restaurantRepo.findById(order.restaurantId as any);
    if (!restaurant || !restaurant.address || !restaurant.address.location) {
      return;
    }

    const [lng, lat] = restaurant.address.location.coordinates;

    // 1. Search Redis Geospatial index for nearby riders within 10 km
    const nearbyRiderUserIds = await this.redisSvc.getNearbyRiders(lng, lat, 10);

    let assignedRiderUserId: string | null = null;

    for (const riderUserId of nearbyRiderUserIds) {
      const profile = await this.riderRepo.findByUserId(riderUserId);
      if (profile && profile.isAvailable && !profile.activeOrderId) {
        assignedRiderUserId = riderUserId;
        break;
      }
    }

    // 2. If no candidate from Redis geo-index, query MongoDB RiderProfiles for available riders
    if (!assignedRiderUserId) {
      const allRiders = await this.riderRepo.findAllWithUser();
      const candidate = allRiders.find((r) => r.isAvailable && !r.activeOrderId);
      if (candidate && candidate.userId) {
        assignedRiderUserId = candidate.userId._id ? candidate.userId._id.toString() : candidate.userId.toString();
      }
    }

    // 3. If an available driver is found, assign immediately
    if (assignedRiderUserId) {
      order.riderId = new Types.ObjectId(assignedRiderUserId);
      order.orderStatus = OrderStatus.OUT_FOR_DELIVERY;
      order.statusTimeline.push({
        status: OrderStatus.OUT_FOR_DELIVERY,
        timestamp: new Date(),
        note: `Kitchen finished preparing order. Nearest driver automatically assigned (${assignedRiderUserId}).`,
      });

      await this.riderRepo.assignActiveOrder(assignedRiderUserId, order._id as any);

      await this.queues.enqueueNotification({
        userId: assignedRiderUserId,
        title: 'New Delivery Assigned! 🛵',
        body: `Order #${order.orderNumber} is ready for pickup at ${restaurant.name}`,
        data: { orderId: order._id.toString() },
      });

      await this.queues.enqueueNotification({
        userId: order.customerId.toString(),
        title: 'Driver Assigned & On The Way! 🛵',
        body: `Your order #${order.orderNumber} has been prepared by the kitchen and picked up.`,
        data: { orderId: order._id.toString() },
      });
    }
  }

  public async getOrderById(orderId: string, requestingUserId?: string, requestingUserRole?: string): Promise<IOrder> {
    const order = await this.orderRepo.findOrderWithDetails(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    if (requestingUserId && requestingUserRole !== UserRole.ADMIN) {
      const customerIdStr = (
        order.customerId && (order.customerId as any)._id
          ? (order.customerId as any)._id
          : order.customerId
      ).toString();

      const riderIdStr = order.riderId
        ? (
            (order.riderId as any)._id
              ? (order.riderId as any)._id
              : order.riderId
          ).toString()
        : null;

      const isCustomer = customerIdStr === requestingUserId;
      const isRider = riderIdStr === requestingUserId;

      let isRestaurantOwner = false;
      const restId =
        order.restaurantId && (order.restaurantId as any)._id
          ? (order.restaurantId as any)._id
          : order.restaurantId;
      const restaurant = await this.restaurantRepo.findById(restId.toString());
      if (restaurant && restaurant.ownerId.toString() === requestingUserId) {
        isRestaurantOwner = true;
      }

      if (!isCustomer && !isRider && !isRestaurantOwner) {
        throw ApiError.forbidden('You are not authorized to view this order');
      }
    }

    return order;
  }

  public async getOrders(
    filter: QueryFilter<IOrder>,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IOrder>> {
    return this.orderRepo.findPaginatedOrders(filter, page, limit);
  }
}

export const orderService = new OrderService();
