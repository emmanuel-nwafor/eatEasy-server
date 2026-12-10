import { Types } from 'mongoose';
import { PaymentChannel } from './common.types';

export interface IOpayInitializeInput {
  userId: string | Types.ObjectId;
  amount: number; // In Kobo (1 NGN = 100 Kobo)
  returnUrl?: string;
  cancelUrl?: string;
}

export interface IOpayInitializeResponse {
  reference: string;
  cashierUrl: string;
  orderNo?: string;
  amount: number;
  currency: string;
  channel: PaymentChannel.OPAY;
}

export interface IOpayWebhookPayload {
  payload: {
    reference: string;
    orderNo: string;
    amount: string | number;
    currency: string;
    status: 'SUCCESS' | 'FAIL' | 'PENDING' | 'CLOSE';
    fee?: string | number;
    channel?: string;
    timestamp?: string | number;
  };
  sha512?: string;
}

export interface IFlutterwaveInitializeInput {
  userId: string | Types.ObjectId;
  amount: number; // In Kobo
  paymentType?: 'card' | 'banktransfer' | 'ussd';
  redirectUrl?: string;
}

export interface IFlutterwaveInitializeResponse {
  reference: string;
  paymentLink: string;
  amount: number;
  currency: string;
  channel: PaymentChannel.FLUTTERWAVE;
}

export interface IFlutterwaveWebhookPayload {
  event: string;
  data: {
    id: number;
    tx_ref: string;
    flw_ref: string;
    amount: number;
    currency: string;
    charged_amount: number;
    status: 'successful' | 'failed';
    customer: {
      id: number;
      name: string;
      email: string;
      phone_number?: string;
    };
  };
}

export interface IInitiateBankTransferPayoutInput {
  userId: string | Types.ObjectId;
  amount: number; // in Kobo
  accountBank: string; // 3-digit bank code
  accountNumber: string;
  narration?: string;
}
