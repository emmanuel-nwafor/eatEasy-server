"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationWorker = exports.enqueueNotification = void 0;
const bullmq_1 = require("bullmq");
const bullmq_2 = require("../config/bullmq");
const User_1 = require("../models/User");
const enqueueNotification = async (notification) => {
    await bullmq_2.notificationQueue.add('send-notification', notification);
};
exports.enqueueNotification = enqueueNotification;
exports.notificationWorker = new bullmq_1.Worker(bullmq_2.QUEUE_NAMES.NOTIFICATION, async (job) => {
    const { userId, title, body, data } = job.data;
    console.log(`[Notification Worker] Dispatching push notification to User ${userId}: "${title}"`);
    const user = await User_1.User.findById(userId);
    if (!user || !user.pushToken) {
        // In-app or fallback notification
        return;
    }
    // Here we can dispatch via Expo Push API / Firebase Cloud Messaging (FCM)
    // For now, logging delivery ready for Expo / FCM payload
    console.log(`[Notification Worker] Sent push to token: ${user.pushToken.substring(0, 15)}...`);
}, {
    connection: bullmq_2.bullmqConnection,
    concurrency: 10,
});
//# sourceMappingURL=notification.queue.js.map