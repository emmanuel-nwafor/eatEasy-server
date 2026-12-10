"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.Order = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const types_1 = require("../types");
const OrderItemSchema = new mongoose_1.Schema({
    menuItemId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    specialInstructions: { type: String },
}, { _id: false });
const OrderStatusHistorySchema = new mongoose_1.Schema({
    status: { type: String, enum: Object.values(types_1.OrderStatus), required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String },
}, { _id: false });
const GiftDetailsSchema = new mongoose_1.Schema({
    recipientName: { type: String, required: true },
    recipientPhone: { type: String, required: true },
    giftMessage: { type: String },
    isSurprise: { type: Boolean, default: false },
    senderDisplayName: { type: String },
}, { _id: false });
const OrderSchema = new mongoose_1.Schema({
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurantId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    riderId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', index: true },
    items: [OrderItemSchema],
    itemsTotal: { type: Number, required: true },
    deliveryFee: { type: Number, required: true, default: 0 },
    serviceFee: { type: Number, required: true, default: 0 },
    tip: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    promoCode: { type: String },
    promoCodeId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'PromoCode' },
    totalAmount: { type: Number, required: true },
    paymentMethod: {
        type: String,
        enum: Object.values(types_1.PaymentMethod),
        default: types_1.PaymentMethod.WALLET,
    },
    paymentStatus: {
        type: String,
        enum: Object.values(types_1.PaymentStatus),
        default: types_1.PaymentStatus.PENDING,
        index: true,
    },
    paymentReference: { type: String },
    orderStatus: {
        type: String,
        enum: Object.values(types_1.OrderStatus),
        default: types_1.OrderStatus.PENDING,
        index: true,
    },
    deliveryAddress: {
        street: { type: String, required: true },
        city: { type: String, required: true },
        state: { type: String, required: true },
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
}, {
    timestamps: true,
});
OrderSchema.index({ customerId: 1, createdAt: -1 });
OrderSchema.index({ restaurantId: 1, orderStatus: 1 });
OrderSchema.index({ riderId: 1, orderStatus: 1 });
OrderSchema.index({ isScheduled: 1, scheduledDeliveryTime: 1 });
exports.Order = mongoose_1.default.model('Order', OrderSchema);
//# sourceMappingURL=Order.js.map