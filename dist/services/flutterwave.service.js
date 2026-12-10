"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.flutterwaveService = exports.FlutterwaveService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = require("mongoose");
const env_1 = require("../config/env");
const wallet_repository_1 = require("../repositories/wallet.repository");
const wallet_transaction_repository_1 = require("../repositories/wallet-transaction.repository");
const user_repository_1 = require("../repositories/user.repository");
const api_error_1 = require("../utils/api-error");
const types_1 = require("../types");
class FlutterwaveService {
    walletRepo;
    txRepo;
    userRepo;
    constructor(walletRepo = wallet_repository_1.walletRepository, txRepo = wallet_transaction_repository_1.walletTransactionRepository, userRepo = user_repository_1.userRepository) {
        this.walletRepo = walletRepo;
        this.txRepo = txRepo;
        this.userRepo = userRepo;
    }
    /**
     * Initialize Flutterwave Payment for Instant Bank Transfer or Debit Card Top-Up
     */
    async initializePayment(input) {
        const { userId, amount, paymentType = 'card', redirectUrl } = input;
        if (amount <= 0) {
            throw api_error_1.ApiError.badRequest('Amount must be strictly positive');
        }
        const user = await this.userRepo.findById(userId.toString());
        if (!user) {
            throw api_error_1.ApiError.notFound('User not found');
        }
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
        if (wallet.isLocked) {
            throw api_error_1.ApiError.forbidden('Wallet is locked. Cannot process payment.');
        }
        const timestamp = Date.now();
        const reference = `TOPUP-FLW-${user._id}-${timestamp}`;
        // Record pending transaction
        await this.txRepo.create({
            walletId: wallet._id,
            userId: user._id,
            type: types_1.WalletTransactionType.TOPUP,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: wallet.balance,
            reference,
            description: `Flutterwave Wallet Top-Up via ${paymentType.toUpperCase()} (₦${(amount / 100).toFixed(2)})`,
            status: types_1.WalletTransactionStatus.PENDING,
            metadata: {
                provider: 'FLUTTERWAVE',
                channel: types_1.PaymentChannel.FLUTTERWAVE,
                paymentType,
                currency: 'NGN',
            },
        });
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
            if (env_1.config.flutterwave.secretKey && !env_1.config.flutterwave.secretKey.includes('mock')) {
                const response = await fetch(`${env_1.config.flutterwave.baseUrl}/payments`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${env_1.config.flutterwave.secretKey}`,
                    },
                    body: JSON.stringify(flwPayload),
                });
                const data = await response.json();
                if (data && data.data && data.data.link) {
                    paymentLink = data.data.link;
                }
            }
        }
        catch (err) {
            console.warn('[Flutterwave Initialize Warning]: API call failed, using mock payment link:', err.message);
        }
        return {
            reference,
            paymentLink,
            amount,
            currency: 'NGN',
            channel: types_1.PaymentChannel.FLUTTERWAVE,
        };
    }
    /**
     * Flutterwave Webhook Handler with Secret Hash Verification
     */
    async handleWebhook(payload, signatureHeader) {
        // Verify Flutterwave Webhook Secret Hash
        if (!signatureHeader) {
            throw api_error_1.ApiError.unauthorized('Missing Flutterwave webhook secret hash signature header');
        }
        const secretHash = env_1.config.flutterwave.webhookSecretHash;
        if (!secretHash) {
            throw api_error_1.ApiError.internal('Flutterwave webhook secret hash not configured');
        }
        const sigBuf = Buffer.from(signatureHeader, 'utf8');
        const secretBuf = Buffer.from(secretHash, 'utf8');
        if (sigBuf.length !== secretBuf.length || !crypto_1.default.timingSafeEqual(sigBuf, secretBuf)) {
            throw api_error_1.ApiError.unauthorized('Invalid Flutterwave webhook secret hash signature');
        }
        const eventData = payload.data || payload;
        const reference = eventData.tx_ref;
        const status = eventData.status;
        if (!reference) {
            throw api_error_1.ApiError.badRequest('Missing tx_ref in Flutterwave webhook payload');
        }
        const existingTx = await this.txRepo.findByReference(reference);
        if (!existingTx) {
            throw api_error_1.ApiError.notFound(`No pending transaction found for reference ${reference}`);
        }
        // Idempotency: avoid double-crediting
        if (existingTx.status === types_1.WalletTransactionStatus.SUCCESS) {
            return { success: true, reference, amount: existingTx.amount };
        }
        if (status === 'successful') {
            const wallet = await this.walletRepo.findById(existingTx.walletId.toString());
            if (!wallet) {
                throw api_error_1.ApiError.notFound('Associated wallet not found');
            }
            const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id, existingTx.amount);
            if (!updatedWallet) {
                throw api_error_1.ApiError.internal('Failed to update wallet ledger balance');
            }
            existingTx.status = types_1.WalletTransactionStatus.SUCCESS;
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
        }
        else {
            existingTx.status = types_1.WalletTransactionStatus.FAILED;
            await existingTx.save();
            return { success: false, reference, amount: existingTx.amount };
        }
    }
    /**
     * Flutterwave Fallback Query Verification
     */
    async verifyPayment(txRef) {
        const existingTx = await this.txRepo.findByReference(txRef);
        if (!existingTx) {
            throw api_error_1.ApiError.notFound(`Transaction #${txRef} not found`);
        }
        if (existingTx.status === types_1.WalletTransactionStatus.SUCCESS) {
            return { status: 'SUCCESS', reference: txRef, amount: existingTx.amount };
        }
        let isSuccess = false;
        try {
            if (env_1.config.flutterwave.secretKey && !env_1.config.flutterwave.secretKey.includes('mock')) {
                const response = await fetch(`${env_1.config.flutterwave.baseUrl}/transactions/verify_by_reference?tx_ref=${txRef}`, {
                    method: 'GET',
                    headers: {
                        Authorization: `Bearer ${env_1.config.flutterwave.secretKey}`,
                    },
                });
                const result = await response.json();
                if (result && result.data && result.data.status === 'successful') {
                    isSuccess = true;
                }
            }
        }
        catch (err) {
            console.warn('[Flutterwave Verify Warning]:', err.message);
        }
        if (isSuccess) {
            const wallet = await this.walletRepo.findById(existingTx.walletId.toString());
            if (wallet) {
                const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id, existingTx.amount);
                existingTx.status = types_1.WalletTransactionStatus.SUCCESS;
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
    async initiateBankPayout(input) {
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
            if (env_1.config.flutterwave.secretKey && !env_1.config.flutterwave.secretKey.includes('mock')) {
                const response = await fetch(`${env_1.config.flutterwave.baseUrl}/transfers`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${env_1.config.flutterwave.secretKey}`,
                    },
                    body: JSON.stringify(payoutPayload),
                });
                const data = await response.json();
                if (data && data.status === 'success' && data.data) {
                    transferId = data.data.id?.toString() || transferId;
                }
                else {
                    isSuccess = false;
                }
            }
        }
        catch (err) {
            console.warn('[Flutterwave Transfer Warning]: API transfer failed, processed in sandbox:', err.message);
        }
        return {
            success: isSuccess,
            transferId,
            reference,
        };
    }
}
exports.FlutterwaveService = FlutterwaveService;
exports.flutterwaveService = new FlutterwaveService();
//# sourceMappingURL=flutterwave.service.js.map