import { Queue, QueueOptions, ConnectionOptions } from 'bullmq';
import { config } from './env';

export const bullmqConnection: ConnectionOptions = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password || undefined,
  tls: config.redis.tls ? {} : undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

export const defaultQueueOptions: QueueOptions = {
  connection: bullmqConnection,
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
export const orderQueue = new Queue('order-queue', defaultQueueOptions);
export const notificationQueue = new Queue('notification-queue', defaultQueueOptions);
export const walletQueue = new Queue('wallet-queue', defaultQueueOptions);

export const QUEUE_NAMES = {
  ORDER: 'order-queue',
  NOTIFICATION: 'notification-queue',
  WALLET: 'wallet-queue',
} as const;
