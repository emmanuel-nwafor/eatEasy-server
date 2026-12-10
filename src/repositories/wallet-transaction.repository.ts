import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { WalletTransaction } from '../models/WalletTransaction';
import { IWalletTransaction, IPaginatedResult } from '../types';

export class WalletTransactionRepository extends BaseRepository<IWalletTransaction> {
  constructor() {
    super(WalletTransaction);
  }

  async findByReference(reference: string): Promise<IWalletTransaction | null> {
    return this.findOne({ reference });
  }

  async findPaginatedByUserId(
    userId: string | Types.ObjectId,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<IWalletTransaction>> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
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
      data: transactions as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const walletTransactionRepository = new WalletTransactionRepository();
