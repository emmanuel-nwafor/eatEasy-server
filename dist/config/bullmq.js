"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUEUE_NAMES = exports.walletQueue = exports.notificationQueue = exports.orderQueue = exports.defaultQueueOptions = exports.bullmqConnection = void 0;
const bullmq_1 = require("bullmq");
const env_1 = require("./env");
exports.bullmqConnection = {
    host: env_1.config.redis.host,
    port: env_1.config.redis.port,
    password: env_1.config.redis.password || undefined,
    tls: env_1.config.redis.tls ? {} : undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
};
exports.defaultQueueOptions = {
    connection: exports.bullmqConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 2000,
        },
        removeOnComplete: {
            count: 100,
        },
        removeOnFail: {
            count: 500,
        },
    },
};
// Queue definitions
exports.orderQueue = new bullmq_1.Queue('order-queue', exports.defaultQueueOptions);
exports.notificationQueue = new bullmq_1.Queue('notification-queue', exports.defaultQueueOptions);
exports.walletQueue = new bullmq_1.Queue('wallet-queue', exports.defaultQueueOptions);
exports.QUEUE_NAMES = {
    ORDER: 'order-queue',
    NOTIFICATION: 'notification-queue',
    WALLET: 'wallet-queue',
};
//# sourceMappingURL=bullmq.js.map