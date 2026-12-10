import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { Wallet } from '../models/Wallet';
import { IWallet } from '../types';

export class WalletRepository extends BaseRepository<IWallet> {
  constructor() {
    super(Wallet);
  }

  async findByUserId(userId: string | Types.ObjectId): Promise<IWallet | null> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    return this.findOne({ userId: userObjectId });
  }

  async atomicIncrementBalance(walletId: Types.ObjectId | string, amount: number): Promise<IWallet | null> {
    return this.model.findByIdAndUpdate(
      walletId,
      { $inc: { balance: amount, ledgerVersion: 1 } },
      { new: true }
    ).exec();
  }

  async atomicConditionalDecrementBalance(
    walletId: Types.ObjectId | string,
    amount: number
  ): Promise<IWallet | null> {
    return this.model.findOneAndUpdate(
      { _id: walletId, balance: { $gte: amount }, isLocked: false },
      { $inc: { balance: -amount, ledgerVersion: 1 } },
      { new: true }
    ).exec();
  }

  async atomicHoldEscrow(walletId: Types.ObjectId | string, amount: number): Promise<IWallet | null> {
    return this.model.findOneAndUpdate(
      { _id: walletId, balance: { $gte: amount }, isLocked: false },
      { $inc: { balance: -amount, escrowBalance: amount, ledgerVersion: 1 } },
      { new: true }
    ).exec();
  }

  async atomicRefundEscrow(walletId: Types.ObjectId | string, amount: number): Promise<IWallet | null> {
    return this.model.findOneAndUpdate(
      { _id: walletId, escrowBalance: { $gte: amount } },
      { $inc: { balance: amount, escrowBalance: -amount, ledgerVersion: 1 } },
      { new: true }
    ).exec();
  }

  async atomicClearEscrow(walletId: Types.ObjectId | string, amount: number): Promise<IWallet | null> {
    return this.model.findOneAndUpdate(
      { _id: walletId, escrowBalance: { $gte: amount } },
      { $inc: { escrowBalance: -amount, ledgerVersion: 1 } },
      { new: true }
    ).exec();
  }

  async getTotalBalance(): Promise<number> {
    const result = await this.model.aggregate([
      { $group: { _id: null, total: { $sum: '$balance' } } },
    ]);
    return result.length > 0 ? result[0].total : 0;
  }
}

export const walletRepository = new WalletRepository();
