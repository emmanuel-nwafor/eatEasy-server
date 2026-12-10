"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderRepository = exports.OrderRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const Order_1 = require("../models/Order");
const types_1 = require("../types");
class OrderRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Order_1.Order);
    }
    async findByOrderNumber(orderNumber) {
        return this.findOne({ orderNumber });
    }
    async findOrderWithDetails(orderId) {
        return this.model
            .findById(orderId)
            .populate('restaurantId', 'name logo address phone')
            .populate('riderId', 'name phone avatar')
            .populate('customerId', 'name phone avatar')
            .exec();
    }
    async findPaginatedOrders(filter, page = 1, limit = 20) {
        const skip = (page - 1) * limit;
        const [orders, total] = await Promise.all([
            this.model
                .find(filter)
                .populate('restaurantId', 'name logo address')
                .populate('riderId', 'name phone')
                .populate('customerId', 'name phone')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.count(filter),
        ]);
        return {
            data: orders,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async appendTimelineStatus(orderId, status, note) {
        return this.model
            .findByIdAndUpdate(orderId, {
            $set: { orderStatus: status },
            $push: {
                statusTimeline: {
                    status,
                    timestamp: new Date(),
                    note: note || `Status transitioned to ${status}`,
                },
            },
        }, { new: true })
            .exec();
    }
    async getOrderMetrics() {
        return this.model.aggregate([
            {
                $group: {
                    _id: '$orderStatus',
                    count: { $sum: 1 },
                    totalAmount: { $sum: '$totalAmount' },
                    deliveryFee: { $sum: '$deliveryFee' },
                    serviceFee: { $sum: '$serviceFee' },
                },
            },
        ]);
    }
    async getVendorOrdersAggregation(restaurantId, startDate, endDate) {
        const match = { restaurantId: new mongoose_1.Types.ObjectId(restaurantId.toString()) };
        if (startDate || endDate) {
            match.createdAt = {};
            if (startDate)
                match.createdAt.$gte = startDate;
            if (endDate)
                match.createdAt.$lte = endDate;
        }
        const [statusGroups, deliveredTotals] = await Promise.all([
            this.model.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: '$orderStatus',
                        count: { $sum: 1 },
                        volume: { $sum: '$totalAmount' },
                        itemsTotal: { $sum: '$itemsTotal' },
                    },
                },
            ]),
            this.model.aggregate([
                {
                    $match: {
                        ...match,
                        orderStatus: types_1.OrderStatus.DELIVERED,
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalGross: { $sum: '$itemsTotal' },
                        totalDelivered: { $sum: 1 },
                        avgPrepDurationMs: {
                            $avg: {
                                $subtract: ['$updatedAt', '$createdAt'],
                            },
                        },
                    },
                },
            ]),
        ]);
        return {
            statusGroups,
            totals: deliveredTotals[0] || { totalGross: 0, totalDelivered: 0, avgPrepDurationMs: 0 },
        };
    }
    async getVendorTopDishes(restaurantId, limit = 5) {
        return this.model.aggregate([
            {
                $match: {
                    restaurantId: new mongoose_1.Types.ObjectId(restaurantId.toString()),
                    orderStatus: types_1.OrderStatus.DELIVERED,
                },
            },
            { $unwind: '$items' },
            {
                $group: {
                    _id: '$items.menuItemId',
                    name: { $first: '$items.name' },
                    quantitySold: { $sum: '$items.quantity' },
                    totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
                },
            },
            { $sort: { quantitySold: -1 } },
            { $limit: limit },
        ]);
    }
    async getVendorTimeSeriesSales(restaurantId, startDate, endDate) {
        return this.model.aggregate([
            {
                $match: {
                    restaurantId: new mongoose_1.Types.ObjectId(restaurantId.toString()),
                    orderStatus: types_1.OrderStatus.DELIVERED,
                    createdAt: { $gte: startDate, $lte: endDate },
                },
            },
            {
                $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    revenue: { $sum: '$itemsTotal' },
                    orderCount: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ]);
    }
    async getAdminRevenueTimeSeries(startDate, endDate, interval = 'daily') {
        const format = interval === 'monthly' ? '%Y-%m' : interval === 'weekly' ? '%Y-W%V' : '%Y-%m-%d';
        return this.model.aggregate([
            {
                $match: {
                    orderStatus: types_1.OrderStatus.DELIVERED,
                    createdAt: { $gte: startDate, $lte: endDate },
                },
            },
            {
                $group: {
                    _id: { $dateToString: { format, date: '$createdAt' } },
                    gmv: { $sum: '$totalAmount' },
                    foodVolume: { $sum: '$itemsTotal' },
                    deliveryFees: { $sum: '$deliveryFee' },
                    serviceFee: { $sum: '$serviceFee' },
                    orders: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ]);
    }
    async getRiderEarningsMetrics(riderUserId) {
        const riderId = new mongoose_1.Types.ObjectId(riderUserId.toString());
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        const [todayStats, weekStats, allTimeStats] = await Promise.all([
            this.model.aggregate([
                {
                    $match: {
                        riderId,
                        orderStatus: types_1.OrderStatus.DELIVERED,
                        createdAt: { $gte: startOfToday },
                    },
                },
                {
                    $group: {
                        _id: null,
                        deliveries: { $sum: 1 },
                        deliveryFees: { $sum: '$deliveryFee' },
                        tips: { $sum: '$tip' },
                    },
                },
            ]),
            this.model.aggregate([
                {
                    $match: {
                        riderId,
                        orderStatus: types_1.OrderStatus.DELIVERED,
                        createdAt: { $gte: startOfWeek },
                    },
                },
                {
                    $group: {
                        _id: null,
                        deliveries: { $sum: 1 },
                        deliveryFees: { $sum: '$deliveryFee' },
                        tips: { $sum: '$tip' },
                    },
                },
            ]),
            this.model.aggregate([
                {
                    $match: {
                        riderId,
                        orderStatus: types_1.OrderStatus.DELIVERED,
                    },
                },
                {
                    $group: {
                        _id: null,
                        deliveries: { $sum: 1 },
                        deliveryFees: { $sum: '$deliveryFee' },
                        tips: { $sum: '$tip' },
                    },
                },
            ]),
        ]);
        return {
            today: todayStats[0] || { deliveries: 0, deliveryFees: 0, tips: 0 },
            week: weekStats[0] || { deliveries: 0, deliveryFees: 0, tips: 0 },
            allTime: allTimeStats[0] || { deliveries: 0, deliveryFees: 0, tips: 0 },
        };
    }
    async findPaginatedRiderTrips(riderUserId, page = 1, limit = 20) {
        const filter = {
            riderId: new mongoose_1.Types.ObjectId(riderUserId.toString()),
            orderStatus: types_1.OrderStatus.DELIVERED,
        };
        return this.findPaginatedOrders(filter, page, limit);
    }
}
exports.OrderRepository = OrderRepository;
exports.orderRepository = new OrderRepository();
//# sourceMappingURL=order.repository.js.map