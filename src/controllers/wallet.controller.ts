import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { WalletService, walletService } from '../services/wallet.service';

export const topUpSchema = z.object({
  amount: z.number().positive('Top-up amount must be strictly positive'),
  reference: z.string().optional(),
  paymentChannel: z.string().default('Bank Transfer / Card'),
  metadata: z.record(z.string(), z.any()).optional(),
});

export const withdrawSchema = z.object({
  amount: z.number().positive('Withdrawal amount must be strictly positive'),
  bankName: z.string().min(2, 'Bank name is required'),
  accountNumber: z.string().min(5, 'Valid account number is required'),
  accountName: z.string().min(2, 'Account holder name is required'),
});

export const payOrderSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  pin: z.string().length(4, '4-digit transaction PIN is required'),
});

export class WalletController extends BaseController {
  constructor(private readonly walletSvc: WalletService = walletService) {
    super();
    this.getBalance = this.getBalance.bind(this);
    this.topUp = this.topUp.bind(this);
    this.withdraw = this.withdraw.bind(this);
    this.getTransactions = this.getTransactions.bind(this);
    this.payOrder = this.payOrder.bind(this);
  }

  public async getBalance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const balance = await this.walletSvc.getBalance(userId);
      this.sendSuccess(res, balance, 'Wallet balance retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async topUp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { amount, reference, paymentChannel, metadata } = req.body;

      const result = await this.walletSvc.topUpWallet({
        userId,
        amount,
        reference,
        paymentChannel,
        metadata,
      });

      this.sendSuccess(
        res,
        result,
        `Successfully credited wallet. New balance: $${(result.newBalance / 100).toFixed(2)}`
      );
    } catch (error) {
      next(error);
    }
  }

  public async withdraw(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { amount, bankName, accountNumber, accountName } = req.body;

      const result = await this.walletSvc.requestWithdrawal({
        userId,
        amount,
        bankName,
        accountNumber,
        accountName,
      });

      this.sendSuccess(
        res,
        result,
        `Withdrawal processed successfully. Remaining balance: $${(result.newBalance / 100).toFixed(2)}`
      );
    } catch (error) {
      next(error);
    }
  }

  public async getTransactions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 20;

      const history = await this.walletSvc.getTransactionHistory(userId, page, limit);
      this.sendPaginated(res, history, 'Wallet transactions retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async payOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { orderId, pin } = req.body;

      const result = await this.walletSvc.payOrderWithWallet(userId, orderId, pin);
      this.sendSuccess(res, result, 'Order paid successfully with wallet');
    } catch (error) {
      next(error);
    }
  }
}

export const walletController = new WalletController();
