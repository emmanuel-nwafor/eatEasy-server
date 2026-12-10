"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.opayService = exports.OpayService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = require("mongoose");
const env_1 = require("../config/env");
const wallet_repository_1 = require("../repositories/wallet.repository");
const wallet_transaction_repository_1 = require("../repositories/wallet-transaction.repository");
const user_repository_1 = require("../repositories/user.repository");
const api_error_1 = require("../utils/api-error");
const types_1 = require("../types");
class OpayService {
    walletRepo;
    txRepo;
    userRepo;
    constructor(walletRepo = wallet_repository_1.walletRepository, txRepo = wallet_transaction_repository_1.walletTransactionRepository, userRepo = user_repository_1.userRepository) {
        this.walletRepo = walletRepo;
        this.txRepo = txRepo;
        this.userRepo = userRepo;
    }
    /**
     * Initialize OPay Cashier Checkout for Wallet Top-Up
     * Generates pending double-entry transaction and requests OPay cashier checkout token
     */
    async initializeTopUp(input) {
        const { userId, amount, returnUrl, cancelUrl } = input;
        if (amount <= 0) {
            throw api_error_1.ApiError.badRequest('Top-up amount must be strictly greater than 0');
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
            throw api_error_1.ApiError.forbidden('Wallet is locked. Cannot initiate top-up.');
        }
        const timestamp = Date.now();
        const reference = `TOPUP-OPAY-${user._id}-${timestamp}`;
        // Create pending ledger transaction for idempotency
        await this.txRepo.create({
            walletId: wallet._id,
            userId: user._id,
            type: types_1.WalletTransactionType.TOPUP,
            amount,
            balanceBefore: wallet.balance,
            balanceAfter: wallet.balance, // remains until settlement
            reference,
            description: `OPay Wallet Top-Up (₦${(amount / 100).toFixed(2)})`,
            status: types_1.WalletTransactionStatus.PENDING,
            metadata: {
                provider: 'OPAY',
                channel: types_1.PaymentChannel.OPAY,
                currency: 'NGN',
                userEmail: user.email,
                userName: user.name,
            },
        });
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
            if (env_1.config.opay.secretKey && !env_1.config.opay.secretKey.includes('mock')) {
                const response = await fetch(`${env_1.config.opay.baseUrl}cashier/initialize`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${env_1.config.opay.secretKey}`,
                        MerchantId: env_1.config.opay.merchantId,
                    },
                    body: JSON.stringify(opayPayload),
                });
                const data = await response.json();
                if (data && data.data && data.data.cashierUrl) {
                    cashierUrl = data.data.cashierUrl;
                    orderNo = data.data.orderNo || orderNo;
                }
            }
        }
        catch (err) {
            console.warn('[OPay Initialize Warning]: API call failed, using mock cashier URL:', err.message);
        }
        return {
            reference,
            cashierUrl,
            orderNo,
            amount,
            currency: 'NGN',
            channel: types_1.PaymentChannel.OPAY,
        };
    }
    /**
     * Cryptographic Webhook Handler for OPay Instant Payment Notifications (IPN)
     */
    async handleWebhook(rawBody, signatureHeader) {
        const payloadObj = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
        const paymentData = payloadObj.payload || payloadObj.data || payloadObj;
        const reference = paymentData.reference;
        const status = paymentData.status;
        if (!reference) {
            throw api_error_1.ApiError.badRequest('Missing reference in OPay webhook payload');
        }
        // 1. Cryptographic HMAC-SHA512 Signature Verification
        if (!signatureHeader) {
            throw api_error_1.ApiError.unauthorized('Missing cryptographic OPay webhook signature header');
        }
        const secretKey = env_1.config.opay.secretKey;
        if (!secretKey) {
            throw api_error_1.ApiError.internal('OPay secret key not configured');
        }
        const computedSignature = crypto_1.default
            .createHmac('sha512', secretKey)
            .update(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody))
            .digest('hex');
        const sigBuffer = Buffer.from(signatureHeader.toLowerCase(), 'utf8');
        const compBuffer = Buffer.from(computedSignature.toLowerCase(), 'utf8');
        if (sigBuffer.length !== compBuffer.length || !crypto_1.default.timingSafeEqual(sigBuffer, compBuffer)) {
            throw api_error_1.ApiError.unauthorized('Invalid cryptographic OPay webhook signature');
        }
        // 2. Fetch Pending Transaction from DB
        const existingTx = await this.txRepo.findByReference(reference);
        if (!existingTx) {
            throw api_error_1.ApiError.notFound(`No pending transaction found for reference ${reference}`);
        }
        // 3. Idempotency Check: if already processed, return success immediately
        if (existingTx.status === types_1.WalletTransactionStatus.SUCCESS) {
            return { success: true, reference, amount: existingTx.amount };
        }
        // 4. Verification of Successful Payment
        if (status === 'SUCCESS' || status === 'successful') {
            const wallet = await this.walletRepo.findById(existingTx.walletId.toString());
            if (!wallet) {
                throw api_error_1.ApiError.notFound('Associated wallet not found');
            }
            // Atomic balance credit
            const updatedWallet = await this.walletRepo.atomicIncrementBalance(wallet._id, existingTx.amount);
            if (!updatedWallet) {
                throw api_error_1.ApiError.internal('Failed to update wallet balance');
            }
            // Mark transaction status SUCCESS
            existingTx.status = types_1.WalletTransactionStatus.SUCCESS;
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
        }
        else {
            existingTx.status = types_1.WalletTransactionStatus.FAILED;
            await existingTx.save();
            return { success: false, reference, amount: existingTx.amount };
        }
    }
    /**
     * Fallback Verification: Query OPay Status API directly
     */
    async verifyPayment(reference) {
        const existingTx = await this.txRepo.findByReference(reference);
        if (!existingTx) {
            throw api_error_1.ApiError.notFound(`Transaction #${reference} not found`);
        }
        if (existingTx.status === types_1.WalletTransactionStatus.SUCCESS) {
            return { status: 'SUCCESS', reference, amount: existingTx.amount };
        }
        // Call OPay Status API if live credentials present
        let opayStatus = 'PENDING';
        try {
            if (env_1.config.opay.secretKey && !env_1.config.opay.secretKey.includes('mock')) {
                const response = await fetch(`${env_1.config.opay.baseUrl}cashier/status`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${env_1.config.opay.secretKey}`,
                        MerchantId: env_1.config.opay.merchantId,
                    },
                    body: JSON.stringify({ reference }),
                });
                const result = await response.json();
                if (result && result.data && result.data.status) {
                    opayStatus = result.data.status;
                }
            }
            else {
                // In dev mock mode, mark success upon explicit verify call
                opayStatus = 'SUCCESS';
            }
        }
        catch (err) {
            console.warn('[OPay Verify Warning]:', err.message);
        }
        if (opayStatus === 'SUCCESS') {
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
            reference,
            amount: existingTx.amount,
        };
    }
}
exports.OpayService = OpayService;
exports.opayService = new OpayService();
//# sourceMappingURL=opay.service.js.map