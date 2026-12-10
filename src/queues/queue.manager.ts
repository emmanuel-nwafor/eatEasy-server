import { Queue, Worker, Job } from 'bullmq';
import { bullmqConnection, defaultQueueOptions, QUEUE_NAMES } from '../config/bullmq';
import { IOrderTimeoutJobData, INotificationJobData, OrderStatus, PaymentMethod, PaymentStatus } from '../types';
import { Order } from '../models/Order';
import { User } from '../models/User';
import { Restaurant } from '../models/Restaurant';
import { walletService } from '../services/wallet.service';

export interface IQueueManager {
  scheduleOrderTimeout(orderId: string, delayMs?: number): Promise<void>;
  scheduleOrderRelease(orderId: string, delayMs: number): Promise<void>;
  enqueueNotification(data: INotificationJobData): Promise<void>;
  closeAll(): Promise<void>;
}

export class QueueManager implements IQueueManager {
  private readonly orderQueue: Queue<IOrderTimeoutJobData>;
  private readonly notificationQueue: Queue<INotificationJobData>;
  private orderWorker?: Worker<IOrderTimeoutJobData>;
  private notificationWorker?: Worker<INotificationJobData>;

  constructor() {
    this.orderQueue = new Queue<IOrderTimeoutJobData>(QUEUE_NAMES.ORDER, defaultQueueOptions);
    this.notificationQueue = new Queue<INotificationJobData>(QUEUE_NAMES.NOTIFICATION, defaultQueueOptions);
  }

  /**
   * Initializes background workers for task execution
   */
  public initializeWorkers(): void {
    this.orderWorker = new Worker<IOrderTimeoutJobData>(
      QUEUE_NAMES.ORDER,
      async (job: Job<IOrderTimeoutJobData>) => {
        const { orderId, type } = job.data;
        console.log(`[OrderWorker] Processing job for Order ${orderId}: ${type}`);

        const order = await Order.findById(orderId);
        if (!order) return;

        // 1. Scheduled Order Release
        if (type === 'RELEASE_SCHEDULED_ORDER') {
          if (order.orderStatus === OrderStatus.SCHEDULED) {
            order.orderStatus = OrderStatus.PENDING;
            order.statusTimeline.push({
              status: OrderStatus.PENDING,
              timestamp: new Date(),
              note: 'Scheduled order activated for restaurant preparation',
            });
            await order.save();

            // Notify restaurant owner
            const restaurant = await Restaurant.findById(order.restaurantId);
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
        if (order.orderStatus === OrderStatus.PENDING) {
          order.orderStatus = OrderStatus.CANCELLED;
          order.cancellationReason = 'Auto-cancelled: Restaurant response timeout';
          order.statusTimeline.push({
            status: OrderStatus.CANCELLED,
            timestamp: new Date(),
            note: 'System auto-cancellation: Restaurant did not confirm within the allowed window',
          });

          if (order.paymentMethod === PaymentMethod.WALLET && order.paymentStatus === PaymentStatus.COMPLETED) {
            await walletService.refundOrder({
              userId: order.customerId,
              orderId: order._id,
              amount: order.totalAmount,
              reason: 'Automatic refund: Order unconfirmed by restaurant',
            });
            order.paymentStatus = PaymentStatus.REFUNDED;
          }

          await order.save();
          console.log(`[OrderWorker] Order #${order.orderNumber} auto-cancelled and refunded.`);
        }
      },
      {
        connection: bullmqConnection,
        concurrency: 5,
      }
    );

    this.orderWorker.on('failed', (job, err) => {
      console.error(`[OrderWorker] Job ${job?.id} failed:`, err.message);
    });

    this.notificationWorker = new Worker<INotificationJobData>(
      QUEUE_NAMES.NOTIFICATION,
      async (job: Job<INotificationJobData>) => {
        const { userId, title, body } = job.data;
        const user = await User.findById(userId);
        if (!user || !user.pushToken) return;

        console.log(`[NotificationWorker] Dispatched push to User ${userId}: "${title}"`);
      },
      {
        connection: bullmqConnection,
        concurrency: 10,
      }
    );

    this.notificationWorker.on('failed', (job, err) => {
      console.error(`[NotificationWorker] Job ${job?.id} failed:`, err.message);
    });

    console.log('[QueueManager] Background workers initialized and listening');
  }

  public async scheduleOrderTimeout(orderId: string, delayMs = 600000): Promise<void> {
    await this.orderQueue.add(
      'order-acceptance-timeout',
      { orderId, type: 'CHECK_ACCEPTANCE_TIMEOUT' },
      { delay: delayMs, jobId: `timeout-${orderId}` }
    );
  }

  public async scheduleOrderRelease(orderId: string, delayMs: number): Promise<void> {
    await this.orderQueue.add(
      'scheduled-order-release',
      { orderId, type: 'RELEASE_SCHEDULED_ORDER' },
      { delay: Math.max(0, delayMs), jobId: `release-${orderId}` }
    );
  }

  public async enqueueNotification(data: INotificationJobData): Promise<void> {
    await this.notificationQueue.add('send-notification', data);
  }

  public async closeAll(): Promise<void> {
    console.log('[QueueManager] Closing background queues and workers...');
    if (this.orderWorker) await this.orderWorker.close();
    if (this.notificationWorker) await this.notificationWorker.close();
    await this.orderQueue.close();
    await this.notificationQueue.close();
    console.log('[QueueManager] Queues and workers closed gracefully.');
  }
}

export const queueManager = new QueueManager();
