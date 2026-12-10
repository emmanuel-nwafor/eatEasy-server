"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletController = exports.WalletController = exports.withdrawSchema = exports.topUpSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const wallet_service_1 = require("../services/wallet.service");
exports.topUpSchema = zod_1.z.object({
    amount: zod_1.z.number().positive('Top-up amount must be strictly positive'),
    reference: zod_1.z.string().optional(),
    paymentChannel: zod_1.z.string().default('Bank Transfer / Card'),
    metadata: zod_1.z.record(zod_1.z.string(), zod_1.z.any()).optional(),
});
exports.withdrawSchema = zod_1.z.object({
    amount: zod_1.z.number().positive('Withdrawal amount must be strictly positive'),
    bankName: zod_1.z.string().min(2, 'Bank name is required'),
    accountNumber: zod_1.z.string().min(5, 'Valid account number is required'),
    accountName: zod_1.z.string().min(2, 'Account holder name is required'),
});
class WalletController extends base_controller_1.BaseController {
    walletSvc;
    constructor(walletSvc = wallet_service_1.walletService) {
        super();
        this.walletSvc = walletSvc;
        this.getBalance = this.getBalance.bind(this);
        this.topUp = this.topUp.bind(this);
        this.withdraw = this.withdraw.bind(this);
        this.getTransactions = this.getTransactions.bind(this);
    }
    async getBalance(req, res, next) {
        try {
            const userId = req.user.userId;
            const balance = await this.walletSvc.getBalance(userId);
            this.sendSuccess(res, balance, 'Wallet balance retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async topUp(req, res, next) {
        try {
            const userId = req.user.userId;
            const { amount, reference, paymentChannel, metadata } = req.body;
            const result = await this.walletSvc.topUpWallet({
                userId,
                amount,
                reference,
                paymentChannel,
                metadata,
            });
            this.sendSuccess(res, result, `Successfully credited wallet. New balance: $${(result.newBalance / 100).toFixed(2)}`);
        }
        catch (error) {
            next(error);
        }
    }
    async withdraw(req, res, next) {
        try {
            const userId = req.user.userId;
            const { amount, bankName, accountNumber, accountName } = req.body;
            const result = await this.walletSvc.requestWithdrawal({
                userId,
                amount,
                bankName,
                accountNumber,
                accountName,
            });
            this.sendSuccess(res, result, `Withdrawal processed successfully. Remaining balance: $${(result.newBalance / 100).toFixed(2)}`);
        }
        catch (error) {
            next(error);
        }
    }
    async getTransactions(req, res, next) {
        try {
            const userId = req.user.userId;
            const page = parseInt(req.query.page, 10) || 1;
            const limit = parseInt(req.query.limit, 10) || 20;
            const history = await this.walletSvc.getTransactionHistory(userId, page, limit);
            this.sendPaginated(res, history, 'Wallet transactions retrieved');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.WalletController = WalletController;
exports.walletController = new WalletController();
//# sourceMappingURL=wallet.controller.js.map