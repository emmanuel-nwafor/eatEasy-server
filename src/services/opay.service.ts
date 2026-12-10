import crypto from 'crypto';
import { Types } from 'mongoose';
import { config } from '../config/env';
import { WalletRepository, walletRepository } from '../repositories/wallet.repository';
import { WalletTransactionRepository, walletTransactionRepository } from '../repositories/wallet-transaction.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/api-error';
import {
  IOpayInitializeInput,
  IOpayInitializeResponse,
  IOpayWebhookPayload,
  PaymentChannel,
  WalletTransactionType,
  WalletTransactionStatus,
} from '../types';

export interface IOpayService {
  initializeTopUp(input: IOpayInitializeInput): Promise<IOpayInitializeResponse>;
  handleWebhook(rawBody: string | any, signatureHeader?: string): Promise<{ success: boolean; reference: string; amount: number }>;
  verifyPayment(reference: string): Promise<{ status: string; reference: string; amount: number }>;
}

export class OpayService implements IOpayService {
  constructor(
    private readonly walletRepo: WalletRepository = walletRepository,
    private readonly txRepo: WalletTransactionRepository = walletTransactionRepository,
    private readonly userRepo: UserRepository = userRepository
  ) {}

  /**
   * Initialize OPay Cashier Checkout for Wallet Top-Up
   * Generates pending double-entry transaction and requests OPay cashier checkout token
   */
  public async initializeTopUp(input: IOpayInitializeInput): Promise<IOpayInitializeResponse> {
    const { userId, amount, returnUrl, cancelUrl } = input;

    if (amount <= 0) {
      throw ApiError.badRequest('Top-up amount must be strictly greater than 0');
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
      throw ApiError.forbidden('Wallet is locked. Cannot initiate top-up.');
    }

    const timestamp = Date.now();
    const reference = `TOPUP-OPAY-${user._id}-${timestamp}`;

    // Create pending ledger transaction for idempotency
    await this.txRepo.create({
      walletId: wallet._id as any,
      userId: user._id as any,
      type: WalletTransactionType.TOPUP,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: wallet.balance, // remains until settlement
      reference,
      description: `OPay Wallet Top-Up (₦${(amount / 100).toFixed(2)})`,
      status: WalletTransactionStatus.PENDING,
      metadata: {
        provider: 'OPAY',
        channel: PaymentChannel.OPAY,
        currency: 'NGN',
        userEmail: user.email,
        userName: user.name,
      },
    } as any);

    // Prepare OPay API Request Payload
    const opayPayload = {
      country: 'NG',
      reference,
      amount: (amount / 100).toFixed(2), // OPay expects decimal string or integer depending on v1/v3 API
      currency: 'NGN',
      returnUrl: returnUrl || `https://eateasy.app/wallet/callback?ref=${reference}`,
      cancelUrl: cancelUrl || `https://eateasy.app/wallet/cancel?ref=${reference}`,
      callbackUrl: `${process.env.APP_BASE_URL || 'https://api.eateasy.app'}/api/payment/opay/webhook`,
      expireAt: 30, // 30 minutes
      userInfo: {
        userEmail: user.email,
        userName: user.name,
        userPhone: user.phone || '08000000000',
      },
      payMethods: ['account', 'qrcode'], // Direct OPay account & QR
    };

    let cashierUrl = `https://testapi.opaycheckout.com/cashier/?reference=${reference}`;
    let orderNo = `OPAY-${timestamp}`;

    try {
      if (config.opay.secretKey && !config.opay.secretKey.includes('mock')) {
        const response = await fetch(`${config.opay.baseUrl}cashier/initialize`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.opay.secretKey}`,
            MerchantId: config.opay.merchantId,
          },
          body: JSON.stringify(opayPayload),
        });

        const data: any = await response.json();
        if (data && data.data && data.data.cashierUrl) {
          cashierUrl = data.data.cashierUrl;
          orderNo = data.data.orderNo || orderNo;
        }
      }
    } catch (err: any) {
      console.warn('[OPay Initialize Warning]: API call failed, using mock cashier URL:', err.message);
    }

    return {
      reference,
      cashierUrl,
      orderNo,
      amount,
      currency: 'NGN',
      channel: PaymentChannel.OPAY,
    };
  }

  /**
   * Cryptographic Webhook Handler for OPay Instant Payment Notifications (IPN)
   */
  public async handleWebhook(
    rawBody: string | any,
    signatureHeader?: string
  ): Promise<{ success: boolean; reference: string; amount: number }> {
    const payloadObj = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
    const paymentData = payloadObj.payload || payloadObj.data || payloadObj;

    const reference = paymentData.reference;
    const status = paymentData.status;

    if (!reference) {
      throw ApiError.badRequest('Missing reference in OPay webhook payload');
    }

    // 1. Cryptographic HMAC-SHA512 Signature Verification
    if (!signatureHeader) {
      throw ApiError.unauthorized('Missing cryptographic OPay webhook signature header');
    }

    const secretKey = config.opay.secretKey;
    if (!secretKey) {
      throw ApiError.internal('OPay secret key not configured');
    }

    const computedSignature = crypto
      .createHmac('sha512', secretKey)
      .update(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody))
      .digest('hex');

    const sigBuffer = Buffer.from(signatureHeader.toLowerCase(), 'utf8');
    const compBuffer = Buffer.from(computedSignature.toLowerCase(), 'utf8');

    if (sigBuffer.length !== compBuffer.length || !crypto.timingSafeEqual(sigBuffer, compBuffer)) {
      throw ApiError.unauthorized('Invalid cryptographic OPay webhook signature');
    }

    // 2. Fetch Pending Transaction from DB
    const existingTx = await this.txRepo.findByReference(reference);
    if (!existingTx) {
      throw ApiError.notFound(`No pending transaction found for reference ${reference}`);
    }

    // 3. Idempotency Check: if already processed, return success immediately
    if (existingTx.status === WalletTransactionStatus.SUCCESS) {
      return { success: true, reference, amount: existingTx.amount };
    }

    // 4. Verification of Successful Payment
    if (status === 'SUCCESS' || status === 'successful') {
      const wallet = await this.walletRepo.findById(existingTx.walletId.toString());
      if (!wallet) {
        throw ApiError.notFound('Associated wallet not found');
      }

      // Atomic balance credit
      const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id as any, existingTx.amount);
      if (!updatedWallet) {
        throw ApiError.internal('Failed to update wallet balance');
      }

      // Mark transaction status SUCCESS
      existingTx.status = WalletTransactionStatus.SUCCESS;
      existingTx.balanceBefore = wallet.balance;
      existingTx.balanceAfter = updatedWallet.balance;
      existingTx.metadata = {
        ...existingTx.metadata,
        settledAt: new Date(),
        opayOrderNo: paymentData.orderNo,
        opayFee: paymentData.fee,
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
   * Fallback Verification: Query OPay Status API directly
   */
  public async verifyPayment(reference: string): Promise<{ status: string; reference: string; amount: number }> {
    const existingTx = await this.txRepo.findByReference(reference);
    if (!existingTx) {
      throw ApiError.notFound(`Transaction #${reference} not found`);
    }

    if (existingTx.status === WalletTransactionStatus.SUCCESS) {
      return { status: 'SUCCESS', reference, amount: existingTx.amount };
    }

    // Call OPay Status API if live credentials present
    let opayStatus = 'PENDING';
    try {
      if (config.opay.secretKey && !config.opay.secretKey.includes('mock')) {
        const response = await fetch(`${config.opay.baseUrl}cashier/status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.opay.secretKey}`,
            MerchantId: config.opay.merchantId,
          },
          body: JSON.stringify({ reference }),
        });

        const result: any = await response.json();
        if (result && result.data && result.data.status) {
          opayStatus = result.data.status;
        }
      } else {
        // In dev mock mode, mark success upon explicit verify call
        opayStatus = 'SUCCESS';
      }
    } catch (err: any) {
      console.warn('[OPay Verify Warning]:', err.message);
    }

    if (opayStatus === 'SUCCESS') {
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
      reference,
      amount: existingTx.amount,
    };
  }
}

export const opayService = new OpayService();
