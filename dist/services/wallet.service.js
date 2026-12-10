"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletService = exports.WalletService = void 0;
const mongoose_1 = require("mongoose");
const wallet_repository_1 = require("../repositories/wallet.repository");
const wallet_transaction_repository_1 = require("../repositories/wallet-transaction.repository");
const user_repository_1 = require("../repositories/user.repository");
const flutterwave_service_1 = require("./flutterwave.service");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class WalletService {
    walletRepo;
    txRepo;
    userRepo;
    flwService;
    constructor(walletRepo = wallet_repository_1.walletRepository, txRepo = wallet_transaction_repository_1.walletTransactionRepository, userRepo = user_repository_1.userRepository, flwService = flutterwave_service_1.flutterwaveService) {
        this.walletRepo = walletRepo;
        this.txRepo = txRepo;
        this.userRepo = userRepo;
        this.flwService = flwService;
    }
    async getOrCreateWallet(userId) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        let wallet = await this.walletRepo.findByUserId(userObjectId);
        if (!wallet) {
            wallet = await this.walletRepo.create({
                userId: userObjectId,
                balance: 0,
                escrowBalance: 0,
                currency: 'NGN',
                isLocked: false,
            });
        }
        return wallet;
    }
    async getBalance(userId) {
        const wallet = await this.getOrCreateWallet(userId);
        return {
            walletId: wallet._id,
            balance: wallet.balance,
            escrowBalance: wallet.escrowBalance || 0,
            currency: wallet.currency,
            isLocked: wallet.isLocked,
        };
    }
    async topUpWallet(params) {
        const { userId, amount, reference, paymentChannel, metadata } = params;
        if (amount <= 0) {
            throw api_error_1.ApiError.badRequest('Top-up amount must be strictly positive');
        }
        const txRef = reference || `TOPUP-${userId}-${Date.now()}`;
        // Verify idempotency
        const existingTx = await this.txRepo.findByReference(txRef);
        if (existingTx) {
            if (existingTx.status === types_1.WalletTransactionStatus.SUCCESS) {
                return {
                    transaction: existingTx,
                    newBalance: existingTx.balanceAfter,
                };
            }
            throw api_error_1.ApiError.conflict('Transaction with this reference is already recorded or processing');
        }
        const wallet = await this.getOrCreateWallet(userId);
        if (wallet.isLocked) {
            throw api_error_1.ApiError.forbidden('Wallet is locked. Cannot process top-up.');
        }
        const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id, amount);
        if (!updatedWallet) {
            throw api_error_1.ApiError.internal('Failed to update wallet ledger');
        }
        const transaction = await this.txRepo.create({
            walletId: wallet._id,
            userId: new mongoose_1.Types.ObjectId(userId),
            type: types_1.WalletTransactionType.TOPUP,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference: txRef,
            description: `Wallet top-up via ${paymentChannel || 'Bank / Card'}`,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: { ...metadata, paymentChannel },
        });
        return {
            transaction,
            newBalance: updatedWallet.balance,
        };
    }
    async debitForOrder(params) {
        const { userId, orderId, amount, description } = params;
        if (amount <= 0) {
            throw api_error_1.ApiError.badRequest('Debit amount must be strictly positive');
        }
        const wallet = await this.getOrCreateWallet(userId);
        if (wallet.isLocked) {
            throw api_error_1.ApiError.forbidden('Wallet is locked. Cannot checkout using wallet balance.');
        }
        if (wallet.balance < amount) {
            throw api_error_1.ApiError.badRequest(`Insufficient wallet balance. Current: $${(wallet.balance / 100).toFixed(2)}, Required: $${(amount / 100).toFixed(2)}`);
        }
        const updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id, amount);
        if (!updatedWallet) {
            throw api_error_1.ApiError.badRequest('Insufficient wallet balance or concurrent transaction lock');
        }
        const reference = `ORD-PAY-${orderId}-${Date.now()}`;
        const transaction = await this.txRepo.create({
            walletId: wallet._id,
            userId: new mongoose_1.Types.ObjectId(userId),
            type: types_1.WalletTransactionType.ORDER_PAYMENT,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference,
            description: description || `Payment for order #${orderId}`,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: { orderId: orderId.toString() },
        });
        return {
            transaction,
            newBalance: updatedWallet.balance,
        };
    }
    async refundOrder(params) {
        const { userId, orderId, amount, reason } = params;
        const wallet = await this.getOrCreateWallet(userId);
        const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id, amount);
        if (!updatedWallet) {
            throw api_error_1.ApiError.internal('Failed to process wallet refund');
        }
        const reference = `ORD-REF-${orderId}-${Date.now()}`;
        const transaction = await this.txRepo.create({
            walletId: wallet._id,
            userId: new mongoose_1.Types.ObjectId(userId),
            type: types_1.WalletTransactionType.ORDER_REFUND,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference,
            description: `Refund for order #${orderId}: ${reason || 'Order cancelled'}`,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: { orderId: orderId.toString(), reason },
        });
        return {
            transaction,
            newBalance: updatedWallet.balance,
        };
    }
    /**
     * Hold customer funds in Escrow during active order preparation & delivery
     */
    async holdEscrow(params) {
        const { userId, orderId, orderNumber, amount } = params;
        if (amount <= 0) {
            throw api_error_1.ApiError.badRequest('Escrow hold amount must be strictly positive');
        }
        const wallet = await this.getOrCreateWallet(userId);
        if (wallet.isLocked) {
            throw api_error_1.ApiError.forbidden('Wallet is locked. Cannot checkout.');
        }
        if (wallet.balance < amount) {
            throw api_error_1.ApiError.badRequest(`Insufficient available wallet balance. Current: ₦${(wallet.balance / 100).toFixed(2)}, Required: ₦${(amount / 100).toFixed(2)}`);
        }
        const updatedWallet = await this.walletRepo.atomicHoldEscrow(wallet._id, amount);
        if (!updatedWallet) {
            throw api_error_1.ApiError.badRequest('Insufficient wallet balance or concurrent transaction lock');
        }
        const reference = `ESCROW-HOLD-${orderNumber}-${Date.now()}`;
        const transaction = await this.txRepo.create({
            walletId: wallet._id,
            userId: new mongoose_1.Types.ObjectId(userId),
            type: types_1.WalletTransactionType.ESCROW_HOLD,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference,
            description: `Escrow hold for order #${orderNumber}`,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: {
                orderId: orderId.toString(),
                orderNumber,
                escrowBalanceAfter: updatedWallet.escrowBalance,
            },
        });
        return {
            transaction,
            newBalance: updatedWallet.balance,
        };
    }
    /**
     * Refund escrow funds back to customer if order cancelled / rejected by kitchen
     */
    async refundEscrow(params) {
        const { userId, orderId, orderNumber, amount, reason } = params;
        const wallet = await this.getOrCreateWallet(userId);
        const updatedWallet = await this.walletRepo.atomicRefundEscrow(wallet._id, amount);
        if (!updatedWallet) {
            throw api_error_1.ApiError.internal('Failed to process escrow refund from customer wallet');
        }
        const reference = `ESCROW-REF-${orderNumber}-${Date.now()}`;
        const transaction = await this.txRepo.create({
            walletId: wallet._id,
            userId: new mongoose_1.Types.ObjectId(userId),
            type: types_1.WalletTransactionType.ORDER_REFUND,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference,
            description: `Escrow refund for order #${orderNumber}: ${reason || 'Order cancelled'}`,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: {
                orderId: orderId.toString(),
                orderNumber,
                reason,
                escrowBalanceAfter: updatedWallet.escrowBalance,
            },
        });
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
    async settleOrderEscrow(params) {
        const { orderId, orderNumber, customerId, vendorUserId, riderUserId, itemsTotal, deliveryFee, tip, platformCommission, } = params;
        const totalEscrowHeld = itemsTotal + deliveryFee + tip + (Math.round(itemsTotal * 0.05)); // total order charge
        // 1. Release customer's escrow hold in ledger
        const customerWallet = await this.getOrCreateWallet(customerId);
        await this.walletRepo.atomicClearEscrow(customerWallet._id, totalEscrowHeld);
        await this.txRepo.create({
            walletId: customerWallet._id,
            userId: new mongoose_1.Types.ObjectId(customerId),
            type: types_1.WalletTransactionType.ESCROW_RELEASE,
            amount: totalEscrowHeld,
            balanceBefore: customerWallet.balance,
            balanceAfter: customerWallet.balance,
            reference: `ESCROW-REL-${orderNumber}-${Date.now()}`,
            description: `Escrow released upon successful delivery of order #${orderNumber}`,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: { orderId: orderId.toString(), orderNumber },
        });
        // 2. Settle Vendor Earnings (Food price minus platform commission)
        const vendorNetEarning = Math.max(0, itemsTotal - platformCommission);
        if (vendorNetEarning > 0) {
            const vendorWallet = await this.getOrCreateWallet(vendorUserId);
            const updatedVendorWallet = await this.walletRepo.atomicIncrementBalance(vendorWallet._id, vendorNetEarning);
            await this.txRepo.create({
                walletId: vendorWallet._id,
                userId: new mongoose_1.Types.ObjectId(vendorUserId),
                type: types_1.WalletTransactionType.VENDOR_EARNING,
                amount: vendorNetEarning,
                balanceBefore: vendorWallet.balance,
                balanceAfter: updatedVendorWallet?.balance || (vendorWallet.balance + vendorNetEarning),
                reference: `VND-EARN-${orderNumber}-${Date.now()}`,
                description: `Food earnings for order #${orderNumber} (Gross: ₦${(itemsTotal / 100).toFixed(2)}, Commission: ₦${(platformCommission / 100).toFixed(2)})`,
                status: types_1.WalletTransactionStatus.SUCCESS,
                metadata: { orderId: orderId.toString(), orderNumber, itemsTotal, platformCommission },
            });
        }
        // 3. Settle Rider Earnings (Delivery fee + 100% tip)
        const riderNetEarning = deliveryFee + tip;
        if (riderUserId && riderNetEarning > 0) {
            const riderWallet = await this.getOrCreateWallet(riderUserId);
            const updatedRiderWallet = await this.walletRepo.atomicIncrementBalance(riderWallet._id, riderNetEarning);
            await this.txRepo.create({
                walletId: riderWallet._id,
                userId: new mongoose_1.Types.ObjectId(riderUserId),
                type: types_1.WalletTransactionType.RIDER_EARNING,
                amount: riderNetEarning,
                balanceBefore: riderWallet.balance,
                balanceAfter: updatedRiderWallet?.balance || (riderWallet.balance + riderNetEarning),
                reference: `RDR-EARN-${orderNumber}-${Date.now()}`,
                description: `Delivery earnings for order #${orderNumber} (Fee: ₦${(deliveryFee / 100).toFixed(2)}, Tip: ₦${(tip / 100).toFixed(2)})`,
                status: types_1.WalletTransactionStatus.SUCCESS,
                metadata: { orderId: orderId.toString(), orderNumber, deliveryFee, tip },
            });
        }
    }
    /**
     * On-demand Vendor & Partner Withdrawals (Vendors can withdraw anytime)
     */
    async requestWithdrawal(params) {
        const { userId, amount, bankName, accountNumber, accountName } = params;
        if (amount <= 0) {
            throw api_error_1.ApiError.badRequest('Withdrawal amount must be strictly positive');
        }
        const user = await this.userRepo.findById(userId.toString());
        if (!user) {
            throw api_error_1.ApiError.notFound('User not found');
        }
        if (!user.isVerified) {
            throw api_error_1.ApiError.forbidden('Identity verification (KYC) approval is required before requesting bank withdrawals');
        }
        const wallet = await this.getOrCreateWallet(userId);
        if (wallet.isLocked) {
            throw api_error_1.ApiError.forbidden('Wallet is locked. Cannot process withdrawal.');
        }
        if (wallet.balance < amount) {
            throw api_error_1.ApiError.badRequest(`Insufficient wallet balance for withdrawal. Current: ₦${(wallet.balance / 100).toFixed(2)}, Requested: ₦${(amount / 100).toFixed(2)}`);
        }
        const updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id, amount);
        if (!updatedWallet) {
            throw api_error_1.ApiError.badRequest('Insufficient wallet balance or concurrent transaction lock');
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
            walletId: wallet._id,
            userId: new mongoose_1.Types.ObjectId(userId),
            type: types_1.WalletTransactionType.VENDOR_PAYOUT,
            amount: -amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference,
            description: `Withdrawal payout to ${bankName} (${accountNumber} - ${accountName})`,
            status: payoutResult.success ? types_1.WalletTransactionStatus.SUCCESS : types_1.WalletTransactionStatus.PENDING,
            metadata: { bankName, accountNumber, accountName, payoutResult },
        });
        return {
            transaction,
            newBalance: updatedWallet.balance,
        };
    }
    /**
     * Periodic Rider Weekend Payouts (Triggerable on schedule or by Admin)
     */
    async processRiderWeekendPayouts(adminId, minThreshold = 2000, riderUserIds) {
        let targetRiders = [];
        if (riderUserIds && riderUserIds.length > 0) {
            targetRiders = riderUserIds;
        }
        else {
            const riders = await this.userRepo.find({ role: types_1.UserRole.RIDER });
            targetRiders = riders.map((r) => r._id.toString());
        }
        let ridersProcessed = 0;
        let totalAmountPaid = 0;
        const payouts = [];
        for (const riderId of targetRiders) {
            const wallet = await this.walletRepo.findByUserId(riderId);
            if (!wallet || wallet.balance < minThreshold || wallet.isLocked) {
                continue;
            }
            const payoutAmount = wallet.balance;
            const updatedWallet = await this.walletRepo.atomicConditionalDecrementBalance(wallet._id, payoutAmount);
            if (!updatedWallet)
                continue;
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
                walletId: wallet._id,
                userId: new mongoose_1.Types.ObjectId(riderId),
                type: types_1.WalletTransactionType.RIDER_PAYOUT,
                amount: -payoutAmount,
                balanceBefore: wallet.balance,
                balanceAfter: updatedWallet.balance,
                reference,
                description: `Automated Weekend Payout of ₦${(payoutAmount / 100).toFixed(2)} (Authorized by Admin ${adminId})`,
                status: payoutResult.success ? types_1.WalletTransactionStatus.SUCCESS : types_1.WalletTransactionStatus.PENDING,
                metadata: { adminId, payoutType: 'WEEKEND_AUTOMATED', minThreshold, payoutResult },
            });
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
    async creditReferralReward(userId, amount, description) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        const wallet = await this.getOrCreateWallet(userObjectId);
        const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id, amount);
        if (!updatedWallet) {
            throw api_error_1.ApiError.internal('Failed to credit referral reward to wallet');
        }
        const reference = `REF-REWARD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const transaction = await this.txRepo.create({
            walletId: wallet._id,
            userId: userObjectId,
            type: types_1.WalletTransactionType.REFERRAL_REWARD,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: updatedWallet.balance,
            reference,
            description,
            status: types_1.WalletTransactionStatus.SUCCESS,
            metadata: { rewardType: 'REFERRAL_MILESTONE', amountKobo: amount },
        });
        return transaction;
    }
    async getTransactionHistory(userId, page = 1, limit = 20) {
        return this.txRepo.findPaginatedByUserId(userId, page, limit);
    }
}
exports.WalletService = WalletService;
exports.walletService = new WalletService();
//# sourceMappingURL=wallet.service.js.map