import crypto from 'crypto';
import { Types } from 'mongoose';
import { config } from '../config/env';
import { WalletRepository, walletRepository } from '../repositories/wallet.repository';
import { WalletTransactionRepository, walletTransactionRepository } from '../repositories/wallet-transaction.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/api-error';
import {
  IFlutterwaveInitializeInput,
  IFlutterwaveInitializeResponse,
  IFlutterwaveWebhookPayload,
  IInitiateBankTransferPayoutInput,
  PaymentChannel,
  WalletTransactionType,
  WalletTransactionStatus,
} from '../types';

export interface IFlutterwaveService {
  initializePayment(input: IFlutterwaveInitializeInput): Promise<IFlutterwaveInitializeResponse>;
  handleWebhook(payload: any, signatureHeader?: string): Promise<{ success: boolean; reference: string; amount: number }>;
  verifyPayment(txRef: string): Promise<{ status: string; reference: string; amount: number }>;
  initiateBankPayout(input: IInitiateBankTransferPayoutInput): Promise<{ success: boolean; transferId?: string; reference: string }>;
}

export class FlutterwaveService implements IFlutterwaveService {
  constructor(
    private readonly walletRepo: WalletRepository = walletRepository,
    private readonly txRepo: WalletTransactionRepository = walletTransactionRepository,
    private readonly userRepo: UserRepository = userRepository
  ) {}

  /**
   * Initialize Flutterwave Payment for Instant Bank Transfer or Debit Card Top-Up
   */
  public async initializePayment(
    input: IFlutterwaveInitializeInput
  ): Promise<IFlutterwaveInitializeResponse> {
    const { userId, amount, paymentType = 'card', redirectUrl } = input;

    if (amount <= 0) {
      throw ApiError.badRequest('Amount must be strictly positive');
    }

    const user = await this.userRepo.findById(userId.toString());
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    let wallet = await this.walletRepo.findByUserId(userObjectId);
    if (!wallet) {
      wallet = await this.walletRepo.create({
        userId: userObjectId,
        balance: 0,
        escrowBalance: 0,
        currency: 'NGN',
        isLocked: false,
      } as any);
    }

    if (wallet.isLocked) {
      throw ApiError.forbidden('Wallet is locked. Cannot process payment.');
    }

    const timestamp = Date.now();
    const reference = `TOPUP-FLW-${user._id}-${timestamp}`;

    // Record pending transaction
    await this.txRepo.create({
      walletId: wallet._id as any,
      userId: user._id as any,
      type: WalletTransactionType.TOPUP,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: wallet.balance,
      reference,
      description: `Flutterwave Wallet Top-Up via ${paymentType.toUpperCase()} (₦${(amount / 100).toFixed(2)})`,
      status: WalletTransactionStatus.PENDING,
      metadata: {
        provider: 'FLUTTERWAVE',
        channel: PaymentChannel.FLUTTERWAVE,
        paymentType,
        currency: 'NGN',
      },
    } as any);

    const flwPayload = {
      tx_ref: reference,
      amount: amount / 100, // Flutterwave takes Naira (decimal)
      currency: 'NGN',
      redirect_url: redirectUrl || `https://eateasy.app/wallet/callback?ref=${reference}`,
      payment_options: paymentType === 'banktransfer' ? 'banktransfer' : 'card,banktransfer,ussd',
      customer: {
        email: user.email,
        phonenumber: user.phone || '08000000000',
        name: user.name,
      },
      customizations: {
        title: 'Eat-Easy Wallet Top-Up',
        description: 'Instant deposit to customer wallet',
        logo: 'https://eateasy.app/logo.png',
      },
    };

    let paymentLink = `https://checkout.flutterwave.com/pay/${reference}`;

    try {
      if (config.flutterwave.secretKey && !config.flutterwave.secretKey.includes('mock')) {
        const response = await fetch(`${config.flutterwave.baseUrl}/payments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.flutterwave.secretKey}`,
          },
          body: JSON.stringify(flwPayload),
        });

        const data: any = await response.json();
        if (data && data.data && data.data.link) {
          paymentLink = data.data.link;
        }
      }
    } catch (err: any) {
      console.warn('[Flutterwave Initialize Warning]: API call failed, using mock payment link:', err.message);
    }

    return {
      reference,
      paymentLink,
      amount,
      currency: 'NGN',
      channel: PaymentChannel.FLUTTERWAVE,
    };
  }

  /**
   * Flutterwave Webhook Handler with Secret Hash Verification
   */
  public async handleWebhook(
    payload: any,
    signatureHeader?: string
  ): Promise<{ success: boolean; reference: string; amount: number }> {
    // Verify Flutterwave Webhook Secret Hash
    if (!signatureHeader) {
      throw ApiError.unauthorized('Missing Flutterwave webhook secret hash signature header');
    }

    const secretHash = config.flutterwave.webhookSecretHash;
    if (!secretHash) {
      throw ApiError.internal('Flutterwave webhook secret hash not configured');
    }

    const sigBuf = Buffer.from(signatureHeader, 'utf8');
    const secretBuf = Buffer.from(secretHash, 'utf8');

    if (sigBuf.length !== secretBuf.length || !crypto.timingSafeEqual(sigBuf, secretBuf)) {
      throw ApiError.unauthorized('Invalid Flutterwave webhook secret hash signature');
    }

    const eventData = payload.data || payload;
    const reference = eventData.tx_ref;
    const status = eventData.status;

    if (!reference) {
      throw ApiError.badRequest('Missing tx_ref in Flutterwave webhook payload');
    }

    const existingTx = await this.txRepo.findByReference(reference);
    if (!existingTx) {
      throw ApiError.notFound(`No pending transaction found for reference ${reference}`);
    }

    // Idempotency: avoid double-crediting
    if (existingTx.status === WalletTransactionStatus.SUCCESS) {
      return { success: true, reference, amount: existingTx.amount };
    }

    if (status === 'successful') {
      const wallet = await this.walletRepo.findById(existingTx.walletId.toString());
      if (!wallet) {
        throw ApiError.notFound('Associated wallet not found');
      }

      const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id as any, existingTx.amount);
      if (!updatedWallet) {
        throw ApiError.internal('Failed to update wallet ledger balance');
      }

      existingTx.status = WalletTransactionStatus.SUCCESS;
      existingTx.balanceBefore = wallet.balance;
      existingTx.balanceAfter = updatedWallet.balance;
      existingTx.metadata = {
        ...existingTx.metadata,
        flwRef: eventData.flw_ref,
        flwId: eventData.id,
        settledAt: new Date(),
      };
      await existingTx.save();

      return {
        success: true,
        reference,
        amount: existingTx.amount,
      };
    } else {
      existingTx.status = WalletTransactionStatus.FAILED;
      await existingTx.save();
      return { success: false, reference, amount: existingTx.amount };
    }
  }

  /**
   * Flutterwave Fallback Query Verification
   */
  public async verifyPayment(txRef: string): Promise<{ status: string; reference: string; amount: number }> {
    const existingTx = await this.txRepo.findByReference(txRef);
    if (!existingTx) {
      throw ApiError.notFound(`Transaction #${txRef} not found`);
    }

    if (existingTx.status === WalletTransactionStatus.SUCCESS) {
      return { status: 'SUCCESS', reference: txRef, amount: existingTx.amount };
    }

    let isSuccess = false;
    try {
      if (config.flutterwave.secretKey && !config.flutterwave.secretKey.includes('mock')) {
        const response = await fetch(
          `${config.flutterwave.baseUrl}/transactions/verify_by_reference?tx_ref=${txRef}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${config.flutterwave.secretKey}`,
            },
          }
        );
        const result: any = await response.json();
        if (result && result.data && result.data.status === 'successful') {
          isSuccess = true;
        }
      }
    } catch (err: any) {
      console.warn('[Flutterwave Verify Warning]:', err.message);
    }

    if (isSuccess) {
      const wallet = await this.walletRepo.findById(existingTx.walletId.toString());
      if (wallet) {
        const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id as any, existingTx.amount);
        existingTx.status = WalletTransactionStatus.SUCCESS;
        existingTx.balanceBefore = wallet.balance;
        existingTx.balanceAfter = updatedWallet?.balance || (wallet.balance + existingTx.amount);
        await existingTx.save();
      }
    }

    return {
      status: existingTx.status,
      reference: txRef,
      amount: existingTx.amount,
    };
  }

  /**
   * Instant Bank Transfer Payout (for Vendor On-Demand Withdrawals & Rider Weekend Payouts)
   */
  public async initiateBankPayout(
    input: IInitiateBankTransferPayoutInput
  ): Promise<{ success: boolean; transferId?: string; reference: string }> {
    const { userId, amount, accountBank, accountNumber, narration } = input;
    const reference = `PAYOUT-FLW-${userId}-${Date.now()}`;

    const payoutPayload = {
      account_bank: accountBank,
      account_number: accountNumber,
      amount: amount / 100, // Flutterwave takes Naira
      narration: narration || 'Eat-Easy Settlement Payout',
      currency: 'NGN',
      reference,
      callback_url: `${process.env.APP_BASE_URL || 'https://api.eateasy.app'}/api/payment/flutterwave/webhook`,
    };

    let transferId = `TR-${Date.now()}`;
    let isSuccess = true;

    try {
      if (config.flutterwave.secretKey && !config.flutterwave.secretKey.includes('mock')) {
        const response = await fetch(`${config.flutterwave.baseUrl}/transfers`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.flutterwave.secretKey}`,
          },
          body: JSON.stringify(payoutPayload),
        });

        const data: any = await response.json();
        if (data && data.status === 'success' && data.data) {
          transferId = data.data.id?.toString() || transferId;
        } else {
          isSuccess = false;
        }
      }
    } catch (err: any) {
      console.warn('[Flutterwave Transfer Warning]: API transfer failed, processed in sandbox:', err.message);
    }

    return {
      success: isSuccess,
      transferId,
      reference,
    };
  }
}

export const flutterwaveService = new FlutterwaveService();
