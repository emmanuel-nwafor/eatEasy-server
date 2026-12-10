import { Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import { WalletRepository, walletRepository } from '../repositories/wallet.repository';
import { WalletTransactionRepository, walletTransactionRepository } from '../repositories/wallet-transaction.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { FlutterwaveService, flutterwaveService } from './flutterwave.service';
import {
  IWallet,
  IWalletTransaction,
  IOrder,
  ITopUpWalletInput,
  IDebitWalletInput,
  IRefundWalletInput,
  IHoldEscrowInput,
  IReleaseEscrowInput,
  ISettleOrderEscrowInput,
  IWithdrawalInput,
  IWalletBalanceResponse,
  IPaginatedResult,
  WalletTransactionType,
  WalletTransactionStatus,
  PaymentMethod,
  PaymentStatus,
  UserRole,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IWalletService {
  getOrCreateWallet(userId: string | Types.ObjectId): Promise<IWallet>;
  getBalance(userId: string | Types.ObjectId): Promise<IWalletBalanceResponse>;
  topUpWallet(params: ITopUpWalletInput): Promise<{ transaction: IWalletTransaction; newBalance: number }>;
  debitForOrder(params: IDebitWalletInput): Promise<{ transaction: IWalletTransaction; newBalance: number }>;
  refundOrder(params: IRefundWalletInput): Promise<{ transaction: IWalletTransaction; newBalance: number }>;
  holdEscrow(params: IHoldEscrowInput): Promise<{ transaction: IWalletTransaction; newBalance: number }>;
  refundEscrow(params: IReleaseEscrowInput): Promise<{ transaction: IWalletTransaction; newBalance: number }>;
  settleOrderEscrow(params: ISettleOrderEscrowInput): Promise<void>;
  requestWithdrawal(params: IWithdrawalInput): Promise<{ transaction: IWalletTransaction; newBalance: number }>;
  processRiderWeekendPayouts(adminId: string, minThreshold?: number, riderUserIds?: string[]): Promise<{ ridersProcessed: number; totalAmountPaid: number; payouts: any[] }>;
  creditReferralReward(userId: string | Types.ObjectId, amount: number, description: string): Promise<IWalletTransaction>;
  getTransactionHistory(userId: string | Types.ObjectId, page?: number, limit?: number): Promise<IPaginatedResult<IWalletTransaction>>;
  payOrderWithWallet(userId: string, orderId: string, pin: string): Promise<{ success: boolean; newBalance: number; order: IOrder }>;
}

export class WalletService implements IWalletService {
  constructor(
    private readonly walletRepo: WalletRepository = walletRepository,
    private readonly txRepo: WalletTransactionRepository = walletTransactionRepository,
    private readonly userRepo: UserRepository = userRepository,
    private readonly flwService: FlutterwaveService = flutterwaveService,
    private readonly orderRepo: OrderRepository = orderRepository
  ) {}

  public async getOrCreateWallet(userId: string | Types.ObjectId): Promise<IWallet> {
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

    return wallet;
  }

  public async getBalance(userId: string | Types.ObjectId): Promise<IWalletBalanceResponse> {
    const wallet = await this.getOrCreateWallet(userId);
    return {
      walletId: wallet._id as any,
      balance: wallet.balance,
      escrowBalance: wallet.escrowBalance || 0,
      currency: wallet.currency,
      isLocked: wallet.isLocked,
    };
  }

  public async topUpWallet(params: ITopUpWalletInput): Promise<{ transaction: IWalletTransaction; newBalance: number }> {
    const { userId, amount, reference, paymentChannel, metadata } = params;

    if (amount <= 0) {
      throw ApiError.badRequest('Top-up amount must be strictly positive');
    }

    const txRef = reference || `TOPUP-${userId}-${Date.now()}`;

    // Verify idempotency
    const existingTx = await this.txRepo.findByReference(txRef);
    if (existingTx) {
      if (existingTx.status === WalletTransactionStatus.SUCCESS) {
        return {
          transaction: existingTx,
          newBalance: existingTx.balanceAfter,
        };
      }
      throw ApiError.conflict('Transaction with this reference is already recorded or processing');
    }

    const wallet = await this.getOrCreateWallet(userId);

    if (wallet.isLocked) {
      throw ApiError.forbidden('Wallet is locked. Cannot process top-up.');
    }

    const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id as any, amount);
    if (!updatedWallet) {
      throw ApiError.internal('Failed to update wallet ledger');
    }

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: new Types.ObjectId(userId),
      type: WalletTransactionType.TOPUP,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference: txRef,
      description: `Wallet top-up via ${paymentChannel || 'Bank / Card'}`,
      status: WalletTransactionStatus.SUCCESS,
      metadata: { ...metadata, paymentChannel },
    } as any);

    return {
      transaction,
      newBalance: updatedWallet.balance,
    };
  }

  public async debitForOrder(params: IDebitWalletInput): Promise<{ transaction: IWalletTransaction; newBalance: number }> {
    const { userId, orderId, amount, description } = params;

    if (amount <= 0) {
      throw ApiError.badRequest('Debit amount must be strictly positive');
    }

    const wallet = await this.getOrCreateWallet(userId);

    if (wallet.isLocked) {
      throw ApiError.forbidden('Wallet is locked. Cannot checkout using wallet balance.');
    }

    if (wallet.balance < amount) {
      throw ApiError.badRequest(
        `Insufficient wallet balance. Current: $${(wallet.balance / 100).toFixed(2)}, Required: $${(amount / 100).toFixed(2)}`
      );
    }

    const updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id as any, amount);
    if (!updatedWallet) {
      throw ApiError.badRequest('Insufficient wallet balance or concurrent transaction lock');
    }

    const reference = `ORD-PAY-${orderId}-${Date.now()}`;

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: new Types.ObjectId(userId),
      type: WalletTransactionType.ORDER_PAYMENT,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference,
      description: description || `Payment for order #${orderId}`,
      status: WalletTransactionStatus.SUCCESS,
      metadata: { orderId: orderId.toString() },
    } as any);

    return {
      transaction,
      newBalance: updatedWallet.balance,
    };
  }

  public async refundOrder(params: IRefundWalletInput): Promise<{ transaction: IWalletTransaction; newBalance: number }> {
    const { userId, orderId, amount, reason } = params;

    const wallet = await this.getOrCreateWallet(userId);
    const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id as any, amount);
    if (!updatedWallet) {
      throw ApiError.internal('Failed to process wallet refund');
    }

    const reference = `ORD-REF-${orderId}-${Date.now()}`;

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: new Types.ObjectId(userId),
      type: WalletTransactionType.ORDER_REFUND,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference,
      description: `Refund for order #${orderId}: ${reason || 'Order cancelled'}`,
      status: WalletTransactionStatus.SUCCESS,
      metadata: { orderId: orderId.toString(), reason },
    } as any);

    return {
      transaction,
      newBalance: updatedWallet.balance,
    };
  }

  /**
   * Hold customer funds in Escrow during active order preparation & delivery
   */
  public async holdEscrow(
    params: IHoldEscrowInput
  ): Promise<{ transaction: IWalletTransaction; newBalance: number }> {
    const { userId, orderId, orderNumber, amount } = params;

    if (amount <= 0) {
      throw ApiError.badRequest('Escrow hold amount must be strictly positive');
    }

    const wallet = await this.getOrCreateWallet(userId);

    if (wallet.isLocked) {
      throw ApiError.forbidden('Wallet is locked. Cannot checkout.');
    }

    if (wallet.balance < amount) {
      throw ApiError.badRequest(
        `Insufficient available wallet balance. Current: ₦${(wallet.balance / 100).toFixed(2)}, Required: ₦${(amount / 100).toFixed(2)}`
      );
    }

    const updatedWallet = await this.walletRepo.atomicHoldEscrow(wallet._id as any, amount);
    if (!updatedWallet) {
      throw ApiError.badRequest('Insufficient wallet balance or concurrent transaction lock');
    }

    const reference = `ESCROW-HOLD-${orderNumber}-${Date.now()}`;

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: new Types.ObjectId(userId),
      type: WalletTransactionType.ESCROW_HOLD,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference,
      description: `Escrow hold for order #${orderNumber}`,
      status: WalletTransactionStatus.SUCCESS,
      metadata: {
        orderId: orderId.toString(),
        orderNumber,
        escrowBalanceAfter: updatedWallet.escrowBalance,
      },
    } as any);

    return {
      transaction,
      newBalance: updatedWallet.balance,
    };
  }

  /**
   * Refund escrow funds back to customer if order cancelled / rejected by kitchen
   */
  public async refundEscrow(
    params: IReleaseEscrowInput
  ): Promise<{ transaction: IWalletTransaction; newBalance: number }> {
    const { userId, orderId, orderNumber, amount, reason } = params;

    const wallet = await this.getOrCreateWallet(userId);
    const updatedWallet = await this.walletRepo.atomicRefundEscrow(wallet._id as any, amount);
    if (!updatedWallet) {
      throw ApiError.internal('Failed to process escrow refund from customer wallet');
    }

    const reference = `ESCROW-REF-${orderNumber}-${Date.now()}`;

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: new Types.ObjectId(userId),
      type: WalletTransactionType.ORDER_REFUND,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference,
      description: `Escrow refund for order #${orderNumber}: ${reason || 'Order cancelled'}`,
      status: WalletTransactionStatus.SUCCESS,
      metadata: {
        orderId: orderId.toString(),
        orderNumber,
        reason,
        escrowBalanceAfter: updatedWallet.escrowBalance,
      },
    } as any);

    return {
      transaction,
      newBalance: updatedWallet.balance,
    };
  }

  /**
   * Settle Order Escrow upon successful delivery:
   * 1. Release customer's escrow hold
   * 2. Credit Vendor Wallet with itemsTotal - platformCommission
   * 3. Credit Rider Wallet with deliveryFee + tip
   */
  public async settleOrderEscrow(params: ISettleOrderEscrowInput): Promise<void> {
    const {
      orderId,
      orderNumber,
      customerId,
      vendorUserId,
      riderUserId,
      itemsTotal,
      deliveryFee,
      tip,
      platformCommission,
    } = params;

    const totalEscrowHeld = itemsTotal + deliveryFee + tip + (Math.round(itemsTotal * 0.05)); // total order charge

    // 1. Release customer's escrow hold in ledger
    const customerWallet = await this.getOrCreateWallet(customerId);
    await this.walletRepo.atomicClearEscrow(customerWallet._id as any, totalEscrowHeld);

    await this.txRepo.create({
      walletId: customerWallet._id as any,
      userId: new Types.ObjectId(customerId),
      type: WalletTransactionType.ESCROW_RELEASE,
      amount: totalEscrowHeld,
      balanceBefore: customerWallet.balance,
      balanceAfter: customerWallet.balance,
      reference: `ESCROW-REL-${orderNumber}-${Date.now()}`,
      description: `Escrow released upon successful delivery of order #${orderNumber}`,
      status: WalletTransactionStatus.SUCCESS,
      metadata: { orderId: orderId.toString(), orderNumber },
    } as any);

    // 2. Settle Vendor Earnings (Food price minus platform commission)
    const vendorNetEarning = Math.max(0, itemsTotal - platformCommission);
    if (vendorNetEarning > 0) {
      const vendorWallet = await this.getOrCreateWallet(vendorUserId);
      const updatedVendorWallet = await this.walletRepo.atomicIncrementBalance(vendorWallet._id as any, vendorNetEarning);

      await this.txRepo.create({
        walletId: vendorWallet._id as any,
        userId: new Types.ObjectId(vendorUserId),
        type: WalletTransactionType.VENDOR_EARNING,
        amount: vendorNetEarning,
        balanceBefore: vendorWallet.balance,
        balanceAfter: updatedVendorWallet?.balance || (vendorWallet.balance + vendorNetEarning),
        reference: `VND-EARN-${orderNumber}-${Date.now()}`,
        description: `Food earnings for order #${orderNumber} (Gross: ₦${(itemsTotal / 100).toFixed(2)}, Commission: ₦${(platformCommission / 100).toFixed(2)})`,
        status: WalletTransactionStatus.SUCCESS,
        metadata: { orderId: orderId.toString(), orderNumber, itemsTotal, platformCommission },
      } as any);
    }

    // 3. Settle Rider Earnings (Delivery fee + 100% tip)
    const riderNetEarning = deliveryFee + tip;
    if (riderUserId && riderNetEarning > 0) {
      const riderWallet = await this.getOrCreateWallet(riderUserId);
      const updatedRiderWallet = await this.walletRepo.atomicIncrementBalance(riderWallet._id as any, riderNetEarning);

      await this.txRepo.create({
        walletId: riderWallet._id as any,
        userId: new Types.ObjectId(riderUserId),
        type: WalletTransactionType.RIDER_EARNING,
        amount: riderNetEarning,
        balanceBefore: riderWallet.balance,
        balanceAfter: updatedRiderWallet?.balance || (riderWallet.balance + riderNetEarning),
        reference: `RDR-EARN-${orderNumber}-${Date.now()}`,
        description: `Delivery earnings for order #${orderNumber} (Fee: ₦${(deliveryFee / 100).toFixed(2)}, Tip: ₦${(tip / 100).toFixed(2)})`,
        status: WalletTransactionStatus.SUCCESS,
        metadata: { orderId: orderId.toString(), orderNumber, deliveryFee, tip },
      } as any);
    }
  }

  /**
   * On-demand Vendor & Partner Withdrawals (Vendors can withdraw anytime)
   */
  public async requestWithdrawal(
    params: IWithdrawalInput
  ): Promise<{ transaction: IWalletTransaction; newBalance: number }> {
    const { userId, amount, bankName, accountNumber, accountName } = params;

    if (amount <= 0) {
      throw ApiError.badRequest('Withdrawal amount must be strictly positive');
    }

    const user = await this.userRepo.findById(userId.toString());
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (!user.isVerified) {
      throw ApiError.forbidden('Identity verification (KYC) approval is required before requesting bank withdrawals');
    }

    const wallet = await this.getOrCreateWallet(userId);

    if (wallet.isLocked) {
      throw ApiError.forbidden('Wallet is locked. Cannot process withdrawal.');
    }

    if (wallet.balance < amount) {
      throw ApiError.badRequest(
        `Insufficient wallet balance for withdrawal. Current: ₦${(wallet.balance / 100).toFixed(2)}, Requested: ₦${(amount / 100).toFixed(2)}`
      );
    }

    const updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id as any, amount);
    if (!updatedWallet) {
      throw ApiError.badRequest('Insufficient wallet balance or concurrent transaction lock');
    }

    const reference = `WITHDRAW-${userId}-${Date.now()}`;

    // Initiate Instant Bank Payout via Flutterwave
    const payoutResult = await this.flwService.initiateBankPayout({
      userId: userId.toString(),
      amount,
      accountBank: bankName,
      accountNumber,
      narration: `Eat-Easy Vendor withdrawal: ${accountName}`,
    });

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: new Types.ObjectId(userId),
      type: WalletTransactionType.VENDOR_PAYOUT,
      amount: -amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference,
      description: `Withdrawal payout to ${bankName} (${accountNumber} - ${accountName})`,
      status: payoutResult.success ? WalletTransactionStatus.SUCCESS : WalletTransactionStatus.PENDING,
      metadata: { bankName, accountNumber, accountName, payoutResult },
    } as any);

    return {
      transaction,
      newBalance: updatedWallet.balance,
    };
  }

  /**
   * Periodic Rider Weekend Payouts (Triggerable on schedule or by Admin)
   */
  public async processRiderWeekendPayouts(
    adminId: string,
    minThreshold = 2000,
    riderUserIds?: string[]
  ): Promise<{ ridersProcessed: number; totalAmountPaid: number; payouts: any[] }> {
    let targetRiders: string[] = [];

    if (riderUserIds && riderUserIds.length > 0) {
      targetRiders = riderUserIds;
    } else {
      const riders = await this.userRepo.find({ role: UserRole.RIDER });
      targetRiders = riders.map((r) => r._id.toString());
    }

    let ridersProcessed = 0;
    let totalAmountPaid = 0;
    const payouts: any[] = [];

    for (const riderId of targetRiders) {
      const wallet = await this.walletRepo.findByUserId(riderId);
      if (!wallet || wallet.balance < minThreshold || wallet.isLocked) {
        continue;
      }

      const payoutAmount = wallet.balance;
      const updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id as any, payoutAmount);
      if (!updatedWallet) continue;

      const reference = `RIDER-WEEKEND-PAY-${riderId}-${Date.now()}`;

      // Initiate automated bank payout via Flutterwave
      const payoutResult = await this.flwService.initiateBankPayout({
        userId: riderId,
        amount: payoutAmount,
        accountBank: '044', // Default Nigerian commercial bank code or fetched from rider bank account record
        accountNumber: '0000000000',
        narration: `Eat-Easy Automated Weekend Rider Payout: Rider #${riderId}`,
      });

      const tx = await this.txRepo.create({
        walletId: wallet._id as any,
        userId: new Types.ObjectId(riderId),
        type: WalletTransactionType.RIDER_PAYOUT,
        amount: -payoutAmount,
        balanceBefore: wallet.balance,
        balanceAfter: updatedWallet.balance,
        reference,
        description: `Automated Weekend Payout of ₦${(payoutAmount / 100).toFixed(2)} (Authorized by Admin ${adminId})`,
        status: payoutResult.success ? WalletTransactionStatus.SUCCESS : WalletTransactionStatus.PENDING,
        metadata: { adminId, payoutType: 'WEEKEND_AUTOMATED', minThreshold, payoutResult },
      } as any);

      ridersProcessed += 1;
      totalAmountPaid += payoutAmount;
      payouts.push({
        riderId,
        amount: payoutAmount,
        transactionId: tx._id,
        reference,
      });
    }

    return {
      ridersProcessed,
      totalAmountPaid,
      payouts,
    };
  }

  public async creditReferralReward(
    userId: string | Types.ObjectId,
    amount: number,
    description: string
  ): Promise<IWalletTransaction> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    const wallet = await this.getOrCreateWallet(userObjectId);

    const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id as any, amount);
    if (!updatedWallet) {
      throw ApiError.internal('Failed to credit referral reward to wallet');
    }

    const reference = `REF-REWARD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const transaction = await this.txRepo.create({
      walletId: wallet._id as any,
      userId: userObjectId,
      type: WalletTransactionType.REFERRAL_REWARD,
      amount,
      balanceBefore: wallet.balance,
      balanceAfter: updatedWallet.balance,
      reference,
      description,
      status: WalletTransactionStatus.SUCCESS,
      metadata: { rewardType: 'REFERRAL_MILESTONE', amountKobo: amount },
    } as any);

    return transaction;
  }

  public async getTransactionHistory(
    userId: string | Types.ObjectId,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IWalletTransaction>> {
    return this.txRepo.findPaginatedByUserId(userId, page, limit);
  }

  public async payOrderWithWallet(
    userId: string,
    orderId: string,
    pin: string
  ): Promise<{ success: boolean; newBalance: number; order: IOrder }> {
    const user = await this.userRepo.findByIdWithPin(userId);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    if (!user.transactionPin) {
      throw ApiError.badRequest('Please set up a 4-digit transaction PIN first before paying with wallet');
    }

    const isMatch = await bcrypt.compare(pin, user.transactionPin);
    if (!isMatch) {
      throw ApiError.badRequest('Invalid 4-digit transaction PIN');
    }

    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    if (order.customerId.toString() !== userId) {
      throw ApiError.forbidden('You are not authorized to pay for this order');
    }

    if (order.paymentStatus === PaymentStatus.COMPLETED) {
      throw ApiError.badRequest('This order has already been paid for');
    }

    // Debit wallet for order
    const debitResult = await this.debitForOrder({
      userId,
      orderId: (order._id as any).toString(),
      amount: order.totalAmount,
      description: `Payment for order #${order.orderNumber}`,
    });

    // Update order payment status
    order.paymentStatus = PaymentStatus.COMPLETED;
    order.paymentMethod = PaymentMethod.WALLET;
    order.paymentReference = debitResult.transaction.reference;
    await order.save();

    return {
      success: true,
      newBalance: debitResult.newBalance,
      order,
    };
  }
}

export const walletService = new WalletService();
