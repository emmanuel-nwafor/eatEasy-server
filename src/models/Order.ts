import mongoose, { Schema } from 'mongoose';
import {
  IOrder,
  IOrderItem,
  IOrderStatusHistory,
  IGiftDetails,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../types';

const OrderItemSchema = new Schema<IOrderItem>(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    specialInstructions: { type: String },
    size: { type: String },
    topUps: [{ type: String }],
    includeEssentials: { type: Boolean, default: false },
    imageUrl: { type: String },
  },
  { _id: false }
);

const OrderStatusHistorySchema = new Schema<IOrderStatusHistory>(
  {
    status: { type: String, enum: Object.values(OrderStatus), required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String },
  },
  { _id: false }
);

const GiftDetailsSchema = new Schema<IGiftDetails>(
  {
    recipientName: { type: String, required: true },
    recipientPhone: { type: String, required: true },
    giftMessage: { type: String },
    isSurprise: { type: Boolean, default: false },
    senderDisplayName: { type: String },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    riderId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    items: [OrderItemSchema],
    itemsTotal: { type: Number, required: true },
    deliveryFee: { type: Number, required: true, default: 0 },
    serviceFee: { type: Number, required: true, default: 0 },
    packagingFee: { type: Number, default: 0 },
    tip: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    promoCode: { type: String },
    promoCodeId: { type: Schema.Types.ObjectId, ref: 'PromoCode' },
    totalAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: Object.values(PaymentMethod),
      default: PaymentMethod.WALLET,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
      index: true,
    },
    paymentReference: { type: String },
    orderStatus: {
      type: String,
      enum: Object.values(OrderStatus),
      default: OrderStatus.PENDING,
      index: true,
    },
    deliveryAddress: {
      street: { type: String, required: true },
      city: { type: String, default: 'Enugu' },
      state: { type: String, default: 'Enugu' },
      postalCode: { type: String },
      contactPhone: { type: String },
      location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] },
      },
    },
    customerNotes: { type: String },
    cancellationReason: { type: String },
    statusTimeline: [OrderStatusHistorySchema],
    estimatedDeliveryTime: { type: Date },

    // Schedule & Gift features
    isScheduled: { type: Boolean, default: false, index: true },
    scheduledDeliveryTime: { type: Date, index: true },
    isGift: { type: Boolean, default: false, index: true },
    giftDetails: { type: GiftDetailsSchema },
  },
  {
    timestamps: true,
  }
);

OrderSchema.index({ customerId: 1, createdAt: -1 });
OrderSchema.index({ restaurantId: 1, orderStatus: 1 });
OrderSchema.index({ riderId: 1, orderStatus: 1 });
OrderSchema.index({ isScheduled: 1, scheduledDeliveryTime: 1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
