"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderController = exports.OrderController = exports.updateOrderStatusSchema = exports.createOrderSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const order_service_1 = require("../services/order.service");
const restaurant_repository_1 = require("../repositories/restaurant.repository");
const types_1 = require("../types");
exports.createOrderSchema = zod_1.z.object({
    restaurantId: zod_1.z.string().min(1, 'Restaurant ID is required'),
    items: zod_1.z
        .array(zod_1.z.object({
        menuItemId: zod_1.z.string().min(1, 'Menu Item ID is required'),
        quantity: zod_1.z.number().int().positive('Quantity must be at least 1'),
        specialInstructions: zod_1.z.string().optional(),
    }))
        .min(1, 'Must include at least 1 item'),
    deliveryAddress: zod_1.z.object({
        street: zod_1.z.string().min(1, 'Street is required'),
        city: zod_1.z.string().min(1, 'City is required'),
        state: zod_1.z.string().min(1, 'State is required'),
        postalCode: zod_1.z.string().optional(),
        contactPhone: zod_1.z.string().optional(),
    }),
    paymentMethod: zod_1.z.nativeEnum(types_1.PaymentMethod).default(types_1.PaymentMethod.WALLET),
    customerNotes: zod_1.z.string().optional(),
    tip: zod_1.z.number().nonnegative().optional(),
    isScheduled: zod_1.z.boolean().default(false),
    scheduledDeliveryTime: zod_1.z.string().optional(),
    isGift: zod_1.z.boolean().default(false),
    giftDetails: zod_1.z
        .object({
        recipientName: zod_1.z.string().min(1, 'Recipient name is required for gifts'),
        recipientPhone: zod_1.z.string().min(1, 'Recipient phone is required for gifts'),
        giftMessage: zod_1.z.string().optional(),
        isSurprise: zod_1.z.boolean().optional(),
        senderDisplayName: zod_1.z.string().optional(),
    })
        .optional(),
});
exports.updateOrderStatusSchema = zod_1.z.object({
    status: zod_1.z.nativeEnum(types_1.OrderStatus),
    note: zod_1.z.string().optional(),
});
class OrderController extends base_controller_1.BaseController {
    orderSvc;
    constructor(orderSvc = order_service_1.orderService) {
        super();
        this.orderSvc = orderSvc;
        this.placeOrder = this.placeOrder.bind(this);
        this.getOrders = this.getOrders.bind(this);
        this.getOrderById = this.getOrderById.bind(this);
        this.updateStatus = this.updateStatus.bind(this);
        this.assignRider = this.assignRider.bind(this);
    }
    async placeOrder(req, res, next) {
        try {
            const customerId = req.user.userId;
            const order = await this.orderSvc.createOrder({
                customerId,
                ...req.body,
            });
            this.sendCreated(res, order, 'Order placed successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getOrders(req, res, next) {
        try {
            const user = req.user;
            const page = parseInt(req.query.page, 10) || 1;
            const limit = parseInt(req.query.limit, 10) || 20;
            let filter = {};
            if (user.role === types_1.UserRole.CUSTOMER) {
                filter.customerId = user.userId;
            }
            else if (user.role === types_1.UserRole.RESTAURANT) {
                const ownedRestaurant = await restaurant_repository_1.restaurantRepository.findByOwnerId(user.userId);
                if (!ownedRestaurant) {
                    this.sendPaginated(res, { data: [], pagination: { page: 1, limit, total: 0, totalPages: 0 } }, 'No restaurant associated with this account');
                    return;
                }
                filter.restaurantId = ownedRestaurant._id;
            }
            else if (user.role === types_1.UserRole.RIDER) {
                filter.riderId = user.userId;
            }
            const result = await this.orderSvc.getOrders(filter, page, limit);
            this.sendPaginated(res, result, 'Orders retrieved successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getOrderById(req, res, next) {
        try {
            const id = req.params.id;
            const user = req.user;
            const order = await this.orderSvc.getOrderById(id, user.userId, user.role);
            this.sendSuccess(res, order, 'Order details retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async updateStatus(req, res, next) {
        try {
            const id = req.params.id;
            const { status, note } = req.body;
            const user = req.user;
            const updated = await this.orderSvc.updateOrderStatus({
                orderId: id,
                newStatus: status,
                actorId: user.userId,
                actorRole: user.role,
                note,
            });
            this.sendSuccess(res, updated, 'Order status updated');
        }
        catch (error) {
            next(error);
        }
    }
    async assignRider(req, res, next) {
        try {
            const id = req.params.id;
            const { riderId } = req.body;
            const updated = await this.orderSvc.assignRider(id, riderId || req.user.userId);
            this.sendSuccess(res, updated, 'Rider assigned to order');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.OrderController = OrderController;
exports.orderController = new OrderController();
//# sourceMappingURL=order.controller.js.map