import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { Order } from '../models/Order';
import { IOrder, OrderStatus, IPaginatedResult, QueryFilter } from '../types';

export class OrderRepository extends BaseRepository<IOrder> {
  constructor() {
    super(Order);
  }

  async findByOrderNumber(orderNumber: string): Promise<IOrder | null> {
    return this.findOne({ orderNumber });
  }

  async findOrderWithDetails(orderId: string): Promise<IOrder | null> {
    return this.model
      .findById(orderId)
      .populate('restaurantId', 'name logo address phone')
      .populate('riderId', 'name phone avatar')
      .populate('customerId', 'name phone avatar')
      .exec();
  }

  async findPaginatedOrders(
    filter: QueryFilter<IOrder>,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IOrder>> {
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
      data: orders as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async appendTimelineStatus(
    orderId: string | Types.ObjectId,
    status: OrderStatus,
    note?: string
  ): Promise<IOrder | null> {
    return this.model
      .findByIdAndUpdate(
        orderId,
        {
          $set: { orderStatus: status },
          $push: {
            statusTimeline: {
              status,
              timestamp: new Date(),
              note: note || `Status transitioned to ${status}`,
            },
          },
        },
        { new: true }
      )
      .exec();
  }

  async getOrderMetrics(): Promise<any[]> {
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

  async getVendorOrdersAggregation(
    restaurantId: string | Types.ObjectId,
    startDate?: Date,
    endDate?: Date
  ): Promise<{ statusGroups: any[]; totals: any }> {
    const match: any = { restaurantId: new Types.ObjectId(restaurantId.toString()) };
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = startDate;
      if (endDate) match.createdAt.$lte = endDate;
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
            orderStatus: OrderStatus.DELIVERED,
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

  async getVendorTopDishes(
    restaurantId: string | Types.ObjectId,
    limit = 5
  ): Promise<any[]> {
    return this.model.aggregate([
      {
        $match: {
          restaurantId: new Types.ObjectId(restaurantId.toString()),
          orderStatus: OrderStatus.DELIVERED,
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

  async getVendorTimeSeriesSales(
    restaurantId: string | Types.ObjectId,
    startDate: Date,
    endDate: Date
  ): Promise<any[]> {
    return this.model.aggregate([
      {
        $match: {
          restaurantId: new Types.ObjectId(restaurantId.toString()),
          orderStatus: OrderStatus.DELIVERED,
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

  async getAdminRevenueTimeSeries(
    startDate: Date,
    endDate: Date,
    interval: 'daily' | 'weekly' | 'monthly' = 'daily'
  ): Promise<any[]> {
    const format = interval === 'monthly' ? '%Y-%m' : interval === 'weekly' ? '%Y-W%V' : '%Y-%m-%d';

    return this.model.aggregate([
      {
        $match: {
          orderStatus: OrderStatus.DELIVERED,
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

  async getRiderEarningsMetrics(riderUserId: string | Types.ObjectId): Promise<any> {
    const riderId = new Types.ObjectId(riderUserId.toString());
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
            orderStatus: OrderStatus.DELIVERED,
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
            orderStatus: OrderStatus.DELIVERED,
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
            orderStatus: OrderStatus.DELIVERED,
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

  async findPaginatedRiderTrips(
    riderUserId: string | Types.ObjectId,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IOrder>> {
    const filter = {
      riderId: new Types.ObjectId(riderUserId.toString()),
      orderStatus: OrderStatus.DELIVERED,
    };
    return this.findPaginatedOrders(filter as any, page, limit);
  }
}

export const orderRepository = new OrderRepository();
