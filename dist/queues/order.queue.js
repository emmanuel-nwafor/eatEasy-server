"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderWorker = exports.scheduleOrderTimeout = void 0;
const bullmq_1 = require("bullmq");
const bullmq_2 = require("../config/bullmq");
const Order_1 = require("../models/Order");
const types_1 = require("../types");
const wallet_service_1 = require("../services/wallet.service");
/**
 * Schedule order acceptance timeout (e.g. 10 minutes)
 */
const scheduleOrderTimeout = async (orderId, delayMs = 600000) => {
    await bullmq_2.orderQueue.add('order-acceptance-timeout', { orderId, type: 'CHECK_ACCEPTANCE_TIMEOUT' }, { delay: delayMs, jobId: `timeout-${orderId}` });
};
exports.scheduleOrderTimeout = scheduleOrderTimeout;
/**
 * Order Background Worker
 */
exports.orderWorker = new bullmq_1.Worker(bullmq_2.QUEUE_NAMES.ORDER, async (job) => {
    const { orderId } = job.data;
    console.log(`[Order Worker] Processing job for Order ${orderId}`);
    const order = await Order_1.Order.findById(orderId);
    if (!order) {
        console.warn(`[Order Worker] Order ${orderId} not found`);
        return;
    }
    // If order is still PENDING after timeout, auto-cancel and refund if paid via wallet
    if (order.orderStatus === types_1.OrderStatus.PENDING) {
        order.orderStatus = types_1.OrderStatus.CANCELLED;
        order.cancellationReason = 'Auto-cancelled: Restaurant did not confirm within the timeframe';
        order.statusTimeline.push({
            status: types_1.OrderStatus.CANCELLED,
            timestamp: new Date(),
            note: 'System auto-cancellation due to restaurant confirmation timeout',
        });
        if (order.paymentMethod === types_1.PaymentMethod.WALLET && order.paymentStatus === types_1.PaymentStatus.COMPLETED) {
            await wallet_service_1.walletService.refundOrder({
                userId: order.customerId,
                orderId: order._id,
                amount: order.totalAmount,
                reason: 'Auto-refund: Restaurant did not confirm order in time',
            });
            order.paymentStatus = types_1.PaymentStatus.REFUNDED;
        }
        await order.save();
        console.log(`[Order Worker] Auto-cancelled Order ${orderId} and processed refund if applicable`);
    }
}, {
    connection: bullmq_2.bullmqConnection,
    concurrency: 5,
});
exports.orderWorker.on('failed', (job, err) => {
    console.error(`[Order Worker] Job ${job?.id} failed:`, err.message);
});
//# sourceMappingURL=order.queue.js.map