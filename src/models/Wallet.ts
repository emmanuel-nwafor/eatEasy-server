import mongoose, { Schema } from 'mongoose';
import { IWallet } from '../types';

const WalletSchema = new Schema<IWallet>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    balance: { type: Number, required: true, default: 0, min: 0 },
    escrowBalance: { type: Number, required: true, default: 0, min: 0 },
    currency: { type: String, default: 'NGN' },
    isLocked: { type: Boolean, default: false },
    ledgerVersion: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

export const Wallet = mongoose.model<IWallet>('Wallet', WalletSchema);
