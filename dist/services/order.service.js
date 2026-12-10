"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderService = exports.OrderService = void 0;
const mongoose_1 = require("mongoose");
const order_repository_1 = require("../repositories/order.repository");
const restaurant_repository_1 = require("../repositories/restaurant.repository");
const menu_item_repository_1 = require("../repositories/menu-item.repository");
const rider_profile_repository_1 = require("../repositories/rider-profile.repository");
const wallet_service_1 = require("./wallet.service");
const redis_service_1 = require("./redis.service");
const queue_manager_1 = require("../queues/queue.manager");
const promo_service_1 = require("./promo.service");
const referral_service_1 = require("./referral.service");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class OrderService {
    orderRepo;
    restaurantRepo;
    menuItemRepo;
    riderRepo;
    walletSvc;
    redisSvc;
    queues;
    promoSvc;
    referralSvc;
    constructor(orderRepo = order_repository_1.orderRepository, restaurantRepo = restaurant_repository_1.restaurantRepository, menuItemRepo = menu_item_repository_1.menuItemRepository, riderRepo = rider_profile_repository_1.riderProfileRepository, walletSvc = wallet_service_1.walletService, redisSvc = redis_service_1.redisService, queues = queue_manager_1.queueManager, promoSvc = promo_service_1.promoService, referralSvc = referral_service_1.referralService) {
        this.orderRepo = orderRepo;
        this.restaurantRepo = restaurantRepo;
        this.menuItemRepo = menuItemRepo;
        this.riderRepo = riderRepo;
        this.walletSvc = walletSvc;
        this.redisSvc = redisSvc;
        this.queues = queues;
        this.promoSvc = promoSvc;
        this.referralSvc = referralSvc;
    }
    async createOrder(input) {
        const { customerId, restaurantId, items, deliveryAddress, paymentMethod, customerNotes, tip = 0, isScheduled = false, scheduledDeliveryTime, isGift = false, giftDetails, } = input;
        if (!items || items.length === 0) {
            throw api_error_1.ApiError.badRequest('Order must contain at least one item');
        }
        // Validate Gift details
        if (isGift) {
            if (!giftDetails || !giftDetails.recipientName || !giftDetails.recipientPhone) {
                throw api_error_1.ApiError.badRequest('Gift deliveries require recipient name and phone number');
            }
        }
        // Validate Scheduled delivery time
        let parsedScheduledDate;
        if (isScheduled) {
            if (!scheduledDeliveryTime) {
                throw api_error_1.ApiError.badRequest('Scheduled delivery time is required for scheduled orders');
            }
            parsedScheduledDate = new Date(scheduledDeliveryTime);
            const minLeadTime = Date.now() + 25 * 60000; // at least 25 minutes in the future
            if (parsedScheduledDate.getTime() < minLeadTime) {
                throw api_error_1.ApiError.badRequest('Scheduled delivery time must be at least 25 minutes in the future');
            }
        }
        const restaurant = await this.restaurantRepo.findById(restaurantId);
        if (!restaurant) {
            throw api_error_1.ApiError.notFound('Restaurant not found');
        }
        // For non-scheduled immediate orders, verify restaurant is open right now
        if (!isScheduled && !restaurant.isOpen) {
            throw api_error_1.ApiError.badRequest('Restaurant is currently closed and not accepting immediate orders');
        }
        // Verify all menu items in DB directly to ensure price integrity
        const itemIds = items.map((i) => i.menuItemId);
        const dbMenuItems = await this.menuItemRepo.findAvailableItemsByIds(itemIds, restaurantId);
        if (dbMenuItems.length !== items.length) {
            throw api_error_1.ApiError.badRequest('One or more selected menu items are unavailable or not offered by this restaurant');
        }
        const dbItemMap = new Map(dbMenuItems.map((item) => [item._id.toString(), item]));
        let itemsTotal = 0;
        const verifiedItems = [];
        for (const item of items) {
            const dbItem = dbItemMap.get(item.menuItemId);
            if (!dbItem)
                continue;
            const lineTotal = dbItem.price * item.quantity;
            itemsTotal += lineTotal;
            verifiedItems.push({
                menuItemId: dbItem._id,
                name: dbItem.name,
                price: dbItem.price,
                quantity: item.quantity,
                specialInstructions: item.specialInstructions,
            });
        }
        if (itemsTotal < restaurant.minimumOrder) {
            throw api_error_1.ApiError.badRequest(`Order total must meet restaurant minimum of ₦${(restaurant.minimumOrder / 100).toFixed(2)}`);
        }
        // Validate and Apply Promo Code if supplied
        let discountAmount = 0;
        let promoCodeId;
        let appliedPromoCode;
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
                promoCodeId = promoResult.promoId ? new mongoose_1.Types.ObjectId(promoResult.promoId) : undefined;
            }
        }
        const deliveryFee = restaurant.deliveryFee || 70000;
        const serviceFee = Math.round(itemsTotal * 0.05);
        const totalAmount = Math.max(0, itemsTotal - discountAmount) + deliveryFee + serviceFee + tip;
        const timestamp = Date.now().toString().slice(-6);
        const randomSuffix = Math.floor(1000 + Math.random() * 9000);
        const orderNumber = `EE-${timestamp}-${randomSuffix}`;
        const initialStatus = isScheduled ? types_1.OrderStatus.SCHEDULED : types_1.OrderStatus.PENDING;
        const initialNote = isScheduled
            ? `Order scheduled for delivery at ${parsedScheduledDate.toISOString()}`
            : isGift
                ? `Gift order placed for ${giftDetails.recipientName} (sent to kitchen)`
                : 'Order placed by customer and sent to kitchen';
        const newOrder = await this.orderRepo.create({
            orderNumber,
            customerId: new mongoose_1.Types.ObjectId(customerId),
            restaurantId: restaurant._id,
            items: verifiedItems,
            itemsTotal,
            deliveryFee,
            serviceFee,
            tip,
            discountAmount,
            promoCode: appliedPromoCode,
            promoCodeId,
            totalAmount,
            paymentMethod,
            paymentStatus: types_1.PaymentStatus.PENDING,
            orderStatus: initialStatus,
            deliveryAddress: deliveryAddress,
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
        });
        // Record promo code redemption usage
        if (promoCodeId) {
            await this.promoSvc.recordPromoUsage(promoCodeId.toString());
        }
        // If paying via wallet, move funds into ESCROW
        if (paymentMethod === types_1.PaymentMethod.WALLET) {
            const escrowResult = await this.walletSvc.holdEscrow({
                userId: customerId,
                orderId: newOrder._id,
                orderNumber,
                amount: totalAmount,
            });
            newOrder.paymentStatus = types_1.PaymentStatus.COMPLETED;
            newOrder.paymentReference = escrowResult.transaction.reference;
            await newOrder.save();
        }
        // Schedule handling:
        if (isScheduled && parsedScheduledDate) {
            const prepWindowMs = (restaurant.estimatedDeliveryTimeMin || 35) * 60000;
            const releaseTimeMs = parsedScheduledDate.getTime() - prepWindowMs;
            const delayMs = Math.max(0, releaseTimeMs - Date.now());
            await this.queues.scheduleOrderRelease(newOrder._id.toString(), delayMs);
        }
        else {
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
    async updateOrderStatus(input) {
        const { orderId, newStatus, actorId, actorRole, note } = input;
        const order = await this.orderRepo.findById(orderId);
        if (!order) {
            throw api_error_1.ApiError.notFound('Order not found');
        }
        const isCustomer = order.customerId.toString() === actorId;
        const isRider = order.riderId && order.riderId.toString() === actorId;
        const isAdmin = actorRole === types_1.UserRole.ADMIN;
        let isRestaurantOwner = false;
        const restaurant = await this.restaurantRepo.findById(order.restaurantId);
        if (restaurant && restaurant.ownerId.toString() === actorId) {
            isRestaurantOwner = true;
        }
        if (!isAdmin && !isCustomer && !isRider && !isRestaurantOwner) {
            throw api_error_1.ApiError.forbidden('You are not authorized to update this order');
        }
        // Cancellation: Refund escrow back to customer
        if (newStatus === types_1.OrderStatus.CANCELLED) {
            if (order.orderStatus === types_1.OrderStatus.DELIVERED) {
                throw api_error_1.ApiError.badRequest('Cannot cancel an order that has already been delivered');
            }
            if (isCustomer && !isAdmin) {
                if (order.orderStatus !== types_1.OrderStatus.PENDING && order.orderStatus !== types_1.OrderStatus.SCHEDULED) {
                    throw api_error_1.ApiError.badRequest('Orders that are already confirmed, being prepared, or out for delivery cannot be cancelled by the customer');
                }
            }
            else if (isRestaurantOwner && !isAdmin) {
                if (order.orderStatus === types_1.OrderStatus.OUT_FOR_DELIVERY) {
                    throw api_error_1.ApiError.badRequest('Cannot cancel an order that is already in transit with a rider');
                }
            }
            else if (isRider && !isAdmin) {
                throw api_error_1.ApiError.forbidden('Riders cannot cancel orders; please request dispatch reassignment');
            }
            order.orderStatus = types_1.OrderStatus.CANCELLED;
            order.cancellationReason = note || `Order cancelled by ${actorRole}`;
            order.statusTimeline.push({
                status: types_1.OrderStatus.CANCELLED,
                timestamp: new Date(),
                note: note || `Order cancelled by ${actorRole}`,
            });
            // Free rider if one was assigned
            if (order.riderId) {
                await this.riderRepo.clearActiveOrder(order.riderId);
            }
            // Refund customer escrow funds if order was paid via wallet
            if (order.paymentMethod === types_1.PaymentMethod.WALLET && order.paymentStatus === types_1.PaymentStatus.COMPLETED) {
                await this.walletSvc.refundEscrow({
                    userId: order.customerId,
                    orderId: order._id,
                    orderNumber: order.orderNumber,
                    amount: order.totalAmount,
                    reason: `Refund for cancelled order #${order.orderNumber}: ${note || 'Order cancellation'}`,
                });
                order.paymentStatus = types_1.PaymentStatus.REFUNDED;
            }
            await order.save();
            return order;
        }
        // Progression role authorizations:
        if (newStatus === types_1.OrderStatus.CONFIRMED ||
            newStatus === types_1.OrderStatus.PREPARING ||
            newStatus === types_1.OrderStatus.READY_FOR_PICKUP) {
            if (!isRestaurantOwner && !isAdmin) {
                throw api_error_1.ApiError.forbidden('Only the restaurant or an administrator can update kitchen preparation status');
            }
        }
        else if (newStatus === types_1.OrderStatus.OUT_FOR_DELIVERY || newStatus === types_1.OrderStatus.DELIVERED) {
            if (!isRider && !isAdmin) {
                throw api_error_1.ApiError.forbidden('Only the assigned rider or an administrator can update delivery status');
            }
        }
        else if (newStatus === types_1.OrderStatus.PENDING || newStatus === types_1.OrderStatus.SCHEDULED) {
            if (!isAdmin) {
                throw api_error_1.ApiError.forbidden('Only administrators can revert orders to scheduled/pending status');
            }
        }
        order.orderStatus = newStatus;
        order.statusTimeline.push({
            status: newStatus,
            timestamp: new Date(),
            note: note || `Status updated to ${newStatus}`,
        });
        // Flow Step: When kitchen finishes preparing (READY_FOR_PICKUP), assign to nearest driver
        if (newStatus === types_1.OrderStatus.READY_FOR_PICKUP && !order.riderId) {
            await this.autoAssignNearestDriver(order);
        }
        // Flow Step: When order is DELIVERED, settle escrow between Customer, Vendor, and Rider
        if (newStatus === types_1.OrderStatus.DELIVERED) {
            const restaurant = await this.restaurantRepo.findById(order.restaurantId);
            if (restaurant && order.paymentStatus === types_1.PaymentStatus.COMPLETED) {
                const platformCommission = Math.round(order.itemsTotal * 0.15); // 15% platform commission
                await this.walletSvc.settleOrderEscrow({
                    orderId: order._id,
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
                await this.riderRepo.clearActiveOrder(order.riderId);
            }
            // Check and process referral qualification for referee customer
            try {
                await this.referralSvc.checkAndProcessOrderReferral(order.customerId.toString(), order._id.toString());
            }
            catch (err) {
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
    async assignRider(orderId, riderId) {
        const order = await this.orderRepo.findById(orderId);
        if (!order) {
            throw api_error_1.ApiError.notFound('Order not found');
        }
        order.riderId = new mongoose_1.Types.ObjectId(riderId);
        order.orderStatus = types_1.OrderStatus.OUT_FOR_DELIVERY;
        order.statusTimeline.push({
            status: types_1.OrderStatus.OUT_FOR_DELIVERY,
            timestamp: new Date(),
            note: `Rider assigned (${riderId}) and dispatched for pickup`,
        });
        await this.riderRepo.assignActiveOrder(riderId, order._id);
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
    async autoAssignNearestDriver(order) {
        const restaurant = await this.restaurantRepo.findById(order.restaurantId);
        if (!restaurant || !restaurant.address || !restaurant.address.location) {
            return;
        }
        const [lng, lat] = restaurant.address.location.coordinates;
        // 1. Search Redis Geospatial index for nearby riders within 10 km
        const nearbyRiderUserIds = await this.redisSvc.getNearbyRiders(lng, lat, 10);
        let assignedRiderUserId = null;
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
            order.riderId = new mongoose_1.Types.ObjectId(assignedRiderUserId);
            order.orderStatus = types_1.OrderStatus.OUT_FOR_DELIVERY;
            order.statusTimeline.push({
                status: types_1.OrderStatus.OUT_FOR_DELIVERY,
                timestamp: new Date(),
                note: `Kitchen finished preparing order. Nearest driver automatically assigned (${assignedRiderUserId}).`,
            });
            await this.riderRepo.assignActiveOrder(assignedRiderUserId, order._id);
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
    async getOrderById(orderId, requestingUserId, requestingUserRole) {
        const order = await this.orderRepo.findOrderWithDetails(orderId);
        if (!order) {
            throw api_error_1.ApiError.notFound('Order not found');
        }
        if (requestingUserId && requestingUserRole !== types_1.UserRole.ADMIN) {
            const customerIdStr = (order.customerId && order.customerId._id
                ? order.customerId._id
                : order.customerId).toString();
            const riderIdStr = order.riderId
                ? (order.riderId._id
                    ? order.riderId._id
                    : order.riderId).toString()
                : null;
            const isCustomer = customerIdStr === requestingUserId;
            const isRider = riderIdStr === requestingUserId;
            let isRestaurantOwner = false;
            const restId = order.restaurantId && order.restaurantId._id
                ? order.restaurantId._id
                : order.restaurantId;
            const restaurant = await this.restaurantRepo.findById(restId.toString());
            if (restaurant && restaurant.ownerId.toString() === requestingUserId) {
                isRestaurantOwner = true;
            }
            if (!isCustomer && !isRider && !isRestaurantOwner) {
                throw api_error_1.ApiError.forbidden('You are not authorized to view this order');
            }
        }
        return order;
    }
    async getOrders(filter, page = 1, limit = 20) {
        return this.orderRepo.findPaginatedOrders(filter, page, limit);
    }
}
exports.OrderService = OrderService;
exports.orderService = new OrderService();
//# sourceMappingURL=order.service.js.map