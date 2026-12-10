"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletRepository = exports.WalletRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const Wallet_1 = require("../models/Wallet");
class WalletRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Wallet_1.Wallet);
    }
    async findByUserId(userId) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        return this.findOne({ userId: userObjectId });
    }
    async atomicIncrementBalance(walletId, amount) {
        return this.model.findByIdAndUpdate(walletId, { $inc: { balance: amount, ledgerVersion: 1 } }, { new: true }).exec();
    }
    async atomicConditionalDecrementBalance(walletId, amount) {
        return this.model.findOneAndUpdate({ _id: walletId, balance: { $gte: amount }, isLocked: false }, { $inc: { balance: -amount, ledgerVersion: 1 } }, { new: true }).exec();
    }
    async atomicHoldEscrow(walletId, amount) {
        return this.model.findOneAndUpdate({ _id: walletId, balance: { $gte: amount }, isLocked: false }, { $inc: { balance: -amount, escrowBalance: amount, ledgerVersion: 1 } }, { new: true }).exec();
    }
    async atomicRefundEscrow(walletId, amount) {
        return this.model.findOneAndUpdate({ _id: walletId, escrowBalance: { $gte: amount } }, { $inc: { balance: amount, escrowBalance: -amount, ledgerVersion: 1 } }, { new: true }).exec();
    }
    async atomicClearEscrow(walletId, amount) {
        return this.model.findOneAndUpdate({ _id: walletId, escrowBalance: { $gte: amount } }, { $inc: { escrowBalance: -amount, ledgerVersion: 1 } }, { new: true }).exec();
    }
    async getTotalBalance() {
        const result = await this.model.aggregate([
            { $group: { _id: null, total: { $sum: '$balance' } } },
        ]);
        return result.length > 0 ? result[0].total : 0;
    }
}
exports.WalletRepository = WalletRepository;
exports.walletRepository = new WalletRepository();
//# sourceMappingURL=wallet.repository.js.map