"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.queueManager = exports.QueueManager = void 0;
const bullmq_1 = require("bullmq");
const bullmq_2 = require("../config/bullmq");
const types_1 = require("../types");
const Order_1 = require("../models/Order");
const User_1 = require("../models/User");
const Restaurant_1 = require("../models/Restaurant");
const wallet_service_1 = require("../services/wallet.service");
class QueueManager {
    orderQueue;
    notificationQueue;
    orderWorker;
    notificationWorker;
    constructor() {
        this.orderQueue = new bullmq_1.Queue(bullmq_2.QUEUE_NAMES.ORDER, bullmq_2.defaultQueueOptions);
        this.notificationQueue = new bullmq_1.Queue(bullmq_2.QUEUE_NAMES.NOTIFICATION, bullmq_2.defaultQueueOptions);
    }
    /**
     * Initializes background workers for task execution
     */
    initializeWorkers() {
        this.orderWorker = new bullmq_1.Worker(bullmq_2.QUEUE_NAMES.ORDER, async (job) => {
            const { orderId, type } = job.data;
            console.log(`[OrderWorker] Processing job for Order ${orderId}: ${type}`);
            const order = await Order_1.Order.findById(orderId);
            if (!order)
                return;
            // 1. Scheduled Order Release
            if (type === 'RELEASE_SCHEDULED_ORDER') {
                if (order.orderStatus === types_1.OrderStatus.SCHEDULED) {
                    order.orderStatus = types_1.OrderStatus.PENDING;
                    order.statusTimeline.push({
                        status: types_1.OrderStatus.PENDING,
                        timestamp: new Date(),
                        note: 'Scheduled order activated for restaurant preparation',
                    });
                    await order.save();
                    // Notify restaurant owner
                    const restaurant = await Restaurant_1.Restaurant.findById(order.restaurantId);
                    if (restaurant) {
                        await this.enqueueNotification({
                            userId: restaurant.ownerId.toString(),
                            title: 'Scheduled Order Activated!',
                            body: `Order #${order.orderNumber} is now ready for preparation!`,
                            data: { orderId: order._id.toString() },
                        });
                    }
                    // Schedule restaurant acceptance timeout (10 mins)
                    await this.scheduleOrderTimeout(order._id.toString(), 600000);
                    console.log(`[OrderWorker] Activated scheduled order #${order.orderNumber}`);
                }
                return;
            }
            // 2. Acceptance Timeout Check
            if (order.orderStatus === types_1.OrderStatus.PENDING) {
                order.orderStatus = types_1.OrderStatus.CANCELLED;
                order.cancellationReason = 'Auto-cancelled: Restaurant response timeout';
                order.statusTimeline.push({
                    status: types_1.OrderStatus.CANCELLED,
                    timestamp: new Date(),
                    note: 'System auto-cancellation: Restaurant did not confirm within the allowed window',
                });
                if (order.paymentMethod === types_1.PaymentMethod.WALLET && order.paymentStatus === types_1.PaymentStatus.COMPLETED) {
                    await wallet_service_1.walletService.refundOrder({
                        userId: order.customerId,
                        orderId: order._id,
                        amount: order.totalAmount,
                        reason: 'Automatic refund: Order unconfirmed by restaurant',
                    });
                    order.paymentStatus = types_1.PaymentStatus.REFUNDED;
                }
                await order.save();
                console.log(`[OrderWorker] Order #${order.orderNumber} auto-cancelled and refunded.`);
            }
        }, {
            connection: bullmq_2.bullmqConnection,
            concurrency: 5,
        });
        this.orderWorker.on('failed', (job, err) => {
            console.error(`[OrderWorker] Job ${job?.id} failed:`, err.message);
        });
        this.notificationWorker = new bullmq_1.Worker(bullmq_2.QUEUE_NAMES.NOTIFICATION, async (job) => {
            const { userId, title, body } = job.data;
            const user = await User_1.User.findById(userId);
            if (!user || !user.pushToken)
                return;
            console.log(`[NotificationWorker] Dispatched push to User ${userId}: "${title}"`);
        }, {
            connection: bullmq_2.bullmqConnection,
            concurrency: 10,
        });
        this.notificationWorker.on('failed', (job, err) => {
            console.error(`[NotificationWorker] Job ${job?.id} failed:`, err.message);
        });
        console.log('[QueueManager] Background workers initialized and listening');
    }
    async scheduleOrderTimeout(orderId, delayMs = 600000) {
        await this.orderQueue.add('order-acceptance-timeout', { orderId, type: 'CHECK_ACCEPTANCE_TIMEOUT' }, { delay: delayMs, jobId: `timeout-${orderId}` });
    }
    async scheduleOrderRelease(orderId, delayMs) {
        await this.orderQueue.add('scheduled-order-release', { orderId, type: 'RELEASE_SCHEDULED_ORDER' }, { delay: Math.max(0, delayMs), jobId: `release-${orderId}` });
    }
    async enqueueNotification(data) {
        await this.notificationQueue.add('send-notification', data);
    }
    async closeAll() {
        console.log('[QueueManager] Closing background queues and workers...');
        if (this.orderWorker)
            await this.orderWorker.close();
        if (this.notificationWorker)
            await this.notificationWorker.close();
        await this.orderQueue.close();
        await this.notificationQueue.close();
        console.log('[QueueManager] Queues and workers closed gracefully.');
    }
}
exports.QueueManager = QueueManager;
exports.queueManager = new QueueManager();
//# sourceMappingURL=queue.manager.js.map