export type OrderJobType = 'CHECK_ACCEPTANCE_TIMEOUT' | 'RELEASE_SCHEDULED_ORDER';

export interface IOrderTimeoutJobData {
  orderId: string;
  type: OrderJobType;
}

export interface INotificationJobData {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, any>;
}
