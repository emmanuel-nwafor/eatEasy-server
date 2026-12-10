"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletTransactionRepository = exports.WalletTransactionRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const WalletTransaction_1 = require("../models/WalletTransaction");
class WalletTransactionRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(WalletTransaction_1.WalletTransaction);
    }
    async findByReference(reference) {
        return this.findOne({ reference });
    }
    async findPaginatedByUserId(userId, page = 1, limit = 20) {
        const userObjectId = typeof userId === 'string' ? new mongoose_1.Types.ObjectId(userId) : userId;
        const skip = (page - 1) * limit;
        const [transactions, total] = await Promise.all([
            this.model
                .find({ userId: userObjectId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            this.count({ userId: userObjectId }),
        ]);
        return {
            data: transactions,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
}
exports.WalletTransactionRepository = WalletTransactionRepository;
exports.walletTransactionRepository = new WalletTransactionRepository();
//# sourceMappingURL=wallet-transaction.repository.js.map