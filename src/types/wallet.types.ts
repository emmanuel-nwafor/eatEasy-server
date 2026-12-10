import { Types, Document } from 'mongoose';
import { WalletTransactionType, WalletTransactionStatus } from './common.types';

export interface IWallet extends Document {
  userId: Types.ObjectId;
  balance: number; // Available liquid funds in lowest denomination (e.g. cents)
  escrowBalance: number; // Funds temporarily held in escrow for active pending orders
  currency: string;
  isLocked: boolean;
  ledgerVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IWalletTransaction extends Document {
  walletId: Types.ObjectId;
  userId: Types.ObjectId;
  type: WalletTransactionType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reference: string;
  description: string;
  status: WalletTransactionStatus;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITopUpWalletInput {
  userId: string | Types.ObjectId;
  amount: number;
  reference?: string;
  paymentChannel?: string;
  metadata?: Record<string, any>;
}

export interface IDebitWalletInput {
  userId: string | Types.ObjectId;
  orderId: string | Types.ObjectId;
  amount: number;
  description?: string;
}

export interface IRefundWalletInput {
  userId: string | Types.ObjectId;
  orderId: string | Types.ObjectId;
  amount: number;
  reason?: string;
}

export interface IHoldEscrowInput {
  userId: string | Types.ObjectId;
  orderId: string | Types.ObjectId;
  orderNumber: string;
  amount: number;
}

export interface IReleaseEscrowInput {
  userId: string | Types.ObjectId;
  orderId: string | Types.ObjectId;
  orderNumber: string;
  amount: number;
  reason?: string;
}

export interface ISettleOrderEscrowInput {
  orderId: string | Types.ObjectId;
  orderNumber: string;
  customerId: string | Types.ObjectId;
  vendorUserId: string | Types.ObjectId;
  riderUserId?: string | Types.ObjectId;
  itemsTotal: number;
  deliveryFee: number;
  tip: number;
  platformCommission: number;
}

export interface IWithdrawalInput {
  userId: string | Types.ObjectId;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export interface IWalletBalanceResponse {
  walletId: Types.ObjectId | string;
  balance: number;
  escrowBalance: number;
  currency: string;
  isLocked: boolean;
}

export interface IRiderPayoutConfig {
  payoutDay: 'SUNDAY' | 'SATURDAY' | 'MONDAY';
  minPayoutThreshold: number; // in cents, e.g. 2000 = $20.00
  autoPayoutEnabled: boolean;
}
