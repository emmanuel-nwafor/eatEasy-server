import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { OpayService, opayService } from '../services/opay.service';
import { FlutterwaveService, flutterwaveService } from '../services/flutterwave.service';

export const opayInitializeSchema = z.object({
  amount: z.number().positive('Top-up amount must be strictly greater than 0'),
  returnUrl: z.string().url('Invalid returnUrl format').optional(),
  cancelUrl: z.string().url('Invalid cancelUrl format').optional(),
});

export const flutterwaveInitializeSchema = z.object({
  amount: z.number().positive('Amount must be strictly greater than 0'),
  paymentType: z.enum(['card', 'banktransfer', 'ussd']).default('card'),
  redirectUrl: z.string().url('Invalid redirectUrl format').optional(),
});

export class PaymentController extends BaseController {
  constructor(
    private readonly opaySvc: OpayService = opayService,
    private readonly flwSvc: FlutterwaveService = flutterwaveService
  ) {
    super();
    this.initializeOpay = this.initializeOpay.bind(this);
    this.handleOpayWebhook = this.handleOpayWebhook.bind(this);
    this.verifyOpay = this.verifyOpay.bind(this);
    this.initializeFlutterwave = this.initializeFlutterwave.bind(this);
    this.handleFlutterwaveWebhook = this.handleFlutterwaveWebhook.bind(this);
    this.verifyFlutterwave = this.verifyFlutterwave.bind(this);
  }

  /**
   * OPay Top-up Initiation
   */
  public async initializeOpay(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { amount, returnUrl, cancelUrl } = req.body;

      const result = await this.opaySvc.initializeTopUp({
        userId,
        amount,
        returnUrl,
        cancelUrl,
      });

      this.sendSuccess(res, result, 'OPay cashier checkout initialized successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * OPay Webhook Listener (Public IPN)
   */
  public async handleOpayWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signatureHeader = (req.headers['sha512'] || req.headers['authorization']) as string | undefined;
      const result = await this.opaySvc.handleWebhook(req.body, signatureHeader);
      this.sendSuccess(res, result, 'OPay webhook processed');
    } catch (error) {
      next(error);
    }
  }

  /**
   * OPay Payment Verification
   */
  public async verifyOpay(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reference = req.params.reference as string;
      const result = await this.opaySvc.verifyPayment(reference);
      this.sendSuccess(res, result, 'OPay payment status verified');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Flutterwave Payment Initiation (Instant Bank Transfer & Debit Cards)
   */
  public async initializeFlutterwave(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { amount, paymentType, redirectUrl } = req.body;

      const result = await this.flwSvc.initializePayment({
        userId,
        amount,
        paymentType,
        redirectUrl,
      });

      this.sendSuccess(res, result, 'Flutterwave payment initialized successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Flutterwave Webhook Listener
   */
  public async handleFlutterwaveWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signatureHeader = req.headers['verif-hash'] as string | undefined;
      const result = await this.flwSvc.handleWebhook(req.body, signatureHeader);
      this.sendSuccess(res, result, 'Flutterwave webhook processed');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Flutterwave Verification
   */
  public async verifyFlutterwave(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const txRef = req.params.txRef as string;
      const result = await this.flwSvc.verifyPayment(txRef);
      this.sendSuccess(res, result, 'Flutterwave payment status verified');
    } catch (error) {
      next(error);
    }
  }
}

export const paymentController = new PaymentController();
