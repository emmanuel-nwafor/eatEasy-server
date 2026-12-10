import { Types, Document } from 'mongoose';
import { IGeoPoint, OrderStatus, PaymentMethod, PaymentStatus, UserRole } from './common.types';

export interface IOrderItem {
  menuItemId: Types.ObjectId;
  name: string;
  price: number;
  quantity: number;
  specialInstructions?: string;
  size?: string;
  topUps?: string[];
  includeEssentials?: boolean;
  imageUrl?: string;
}

export interface IOrderStatusHistory {
  status: OrderStatus;
  timestamp: Date;
  note?: string;
}

export interface IOrderDeliveryAddress {
  street: string;
  city: string;
  state: string;
  postalCode?: string;
  contactPhone?: string;
  location?: IGeoPoint;
}

export interface IGiftDetails {
  recipientName: string;
  recipientPhone: string;
  giftMessage?: string;
  isSurprise?: boolean;
  senderDisplayName?: string;
}

export interface IOrder extends Document {
  orderNumber: string;
  customerId: Types.ObjectId;
  restaurantId: Types.ObjectId;
  riderId?: Types.ObjectId;
  items: IOrderItem[];
  itemsTotal: number;
  deliveryFee: number;
  serviceFee: number;
  packagingFee?: number;
  tip: number;
  discountAmount?: number;
  promoCode?: string;
  promoCodeId?: Types.ObjectId;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  orderStatus: OrderStatus;
  deliveryAddress: IOrderDeliveryAddress;
  customerNotes?: string;
  cancellationReason?: string;
  statusTimeline: IOrderStatusHistory[];
  estimatedDeliveryTime?: Date;
  // Schedule & Gift features
  isScheduled: boolean;
  scheduledDeliveryTime?: Date;
  isGift: boolean;
  giftDetails?: IGiftDetails;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICreateOrderItemInput {
  menuItemId: string;
  quantity: number;
  specialInstructions?: string;
  size?: string;
  topUps?: string[];
  includeEssentials?: boolean;
  imageUrl?: string;
  price?: number;
  name?: string;
}

export interface ICreateOrderInput {
  customerId: string;
  restaurantId: string;
  items: ICreateOrderItemInput[];
  deliveryAddress: {
    street: string;
    city?: string;
    state?: string;
    postalCode?: string;
    contactPhone?: string;
    location?: {
      type: 'Point';
      coordinates: [number, number];
    };
  };
  paymentMethod: PaymentMethod;
  customerNotes?: string;
  tip?: number;
  packagingFee?: number;
  promoCode?: string;
  // Schedule & Gift inputs
  isScheduled?: boolean;
  scheduledDeliveryTime?: string | Date;
  isGift?: boolean;
  giftDetails?: IGiftDetails;
}

export interface IUpdateOrderStatusInput {
  orderId: string;
  newStatus: OrderStatus;
  actorId: string;
  actorRole: UserRole;
  note?: string;
}
