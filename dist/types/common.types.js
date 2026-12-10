"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageType = exports.ConversationType = exports.CallStatus = exports.CallType = exports.WalletTransactionStatus = exports.WalletTransactionType = exports.PaymentStatus = exports.PaymentChannel = exports.PaymentMethod = exports.OrderStatus = exports.UserRole = void 0;
var UserRole;
(function (UserRole) {
    UserRole["CUSTOMER"] = "CUSTOMER";
    UserRole["RESTAURANT"] = "RESTAURANT";
    UserRole["RIDER"] = "RIDER";
    UserRole["ADMIN"] = "ADMIN";
})(UserRole || (exports.UserRole = UserRole = {}));
var OrderStatus;
(function (OrderStatus) {
    OrderStatus["SCHEDULED"] = "SCHEDULED";
    OrderStatus["PENDING"] = "PENDING";
    OrderStatus["CONFIRMED"] = "CONFIRMED";
    OrderStatus["PREPARING"] = "PREPARING";
    OrderStatus["READY_FOR_PICKUP"] = "READY_FOR_PICKUP";
    OrderStatus["OUT_FOR_DELIVERY"] = "OUT_FOR_DELIVERY";
    OrderStatus["DELIVERED"] = "DELIVERED";
    OrderStatus["CANCELLED"] = "CANCELLED";
})(OrderStatus || (exports.OrderStatus = OrderStatus = {}));
var PaymentMethod;
(function (PaymentMethod) {
    PaymentMethod["WALLET"] = "WALLET";
    PaymentMethod["CARD"] = "CARD";
    PaymentMethod["CASH_ON_DELIVERY"] = "CASH_ON_DELIVERY";
})(PaymentMethod || (exports.PaymentMethod = PaymentMethod = {}));
var PaymentChannel;
(function (PaymentChannel) {
    PaymentChannel["OPAY"] = "OPAY";
    PaymentChannel["FLUTTERWAVE"] = "FLUTTERWAVE";
    PaymentChannel["BANK_TRANSFER"] = "BANK_TRANSFER";
    PaymentChannel["DEBIT_CARD"] = "DEBIT_CARD";
    PaymentChannel["WALLET"] = "WALLET";
})(PaymentChannel || (exports.PaymentChannel = PaymentChannel = {}));
var PaymentStatus;
(function (PaymentStatus) {
    PaymentStatus["PENDING"] = "PENDING";
    PaymentStatus["COMPLETED"] = "COMPLETED";
    PaymentStatus["FAILED"] = "FAILED";
    PaymentStatus["REFUNDED"] = "REFUNDED";
})(PaymentStatus || (exports.PaymentStatus = PaymentStatus = {}));
var WalletTransactionType;
(function (WalletTransactionType) {
    WalletTransactionType["TOPUP"] = "TOPUP";
    WalletTransactionType["ORDER_PAYMENT"] = "ORDER_PAYMENT";
    WalletTransactionType["ORDER_REFUND"] = "ORDER_REFUND";
    WalletTransactionType["ESCROW_HOLD"] = "ESCROW_HOLD";
    WalletTransactionType["ESCROW_RELEASE"] = "ESCROW_RELEASE";
    WalletTransactionType["VENDOR_EARNING"] = "VENDOR_EARNING";
    WalletTransactionType["RIDER_EARNING"] = "RIDER_EARNING";
    WalletTransactionType["VENDOR_PAYOUT"] = "VENDOR_PAYOUT";
    WalletTransactionType["RIDER_PAYOUT"] = "RIDER_PAYOUT";
    WalletTransactionType["TRANSFER_IN"] = "TRANSFER_IN";
    WalletTransactionType["TRANSFER_OUT"] = "TRANSFER_OUT";
    WalletTransactionType["PAYOUT"] = "PAYOUT";
    WalletTransactionType["ADMIN_ADJUSTMENT"] = "ADMIN_ADJUSTMENT";
    WalletTransactionType["REFERRAL_REWARD"] = "REFERRAL_REWARD";
})(WalletTransactionType || (exports.WalletTransactionType = WalletTransactionType = {}));
var WalletTransactionStatus;
(function (WalletTransactionStatus) {
    WalletTransactionStatus["PENDING"] = "PENDING";
    WalletTransactionStatus["SUCCESS"] = "SUCCESS";
    WalletTransactionStatus["FAILED"] = "FAILED";
})(WalletTransactionStatus || (exports.WalletTransactionStatus = WalletTransactionStatus = {}));
var CallType;
(function (CallType) {
    CallType["AUDIO"] = "AUDIO";
    CallType["VIDEO"] = "VIDEO";
})(CallType || (exports.CallType = CallType = {}));
var CallStatus;
(function (CallStatus) {
    CallStatus["INITIATED"] = "INITIATED";
    CallStatus["RINGING"] = "RINGING";
    CallStatus["ACCEPTED"] = "ACCEPTED";
    CallStatus["REJECTED"] = "REJECTED";
    CallStatus["MISSED"] = "MISSED";
    CallStatus["ENDED"] = "ENDED";
})(CallStatus || (exports.CallStatus = CallStatus = {}));
var ConversationType;
(function (ConversationType) {
    ConversationType["CUSTOMER_RESTAURANT"] = "CUSTOMER_RESTAURANT";
    ConversationType["CUSTOMER_RIDER"] = "CUSTOMER_RIDER";
    ConversationType["RESTAURANT_RIDER"] = "RESTAURANT_RIDER";
})(ConversationType || (exports.ConversationType = ConversationType = {}));
var MessageType;
(function (MessageType) {
    MessageType["TEXT"] = "TEXT";
    MessageType["IMAGE"] = "IMAGE";
    MessageType["LOCATION"] = "LOCATION";
})(MessageType || (exports.MessageType = MessageType = {}));
//# sourceMappingURL=common.types.js.map