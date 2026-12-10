import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../core/base.controller';
import { ReferralService, referralService } from '../services/referral.service';

export class ReferralController extends BaseController {
  constructor(private readonly referralSvc: ReferralService = referralService) {
    super();
    this.getMyReferralStats = this.getMyReferralStats.bind(this);
    this.getMyReferralsList = this.getMyReferralsList.bind(this);
    this.getAdminReferralMetrics = this.getAdminReferralMetrics.bind(this);
  }

  public async getMyReferralStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const stats = await this.referralSvc.getUserReferralStats(userId);
      this.sendSuccess(res, stats, 'Referral statistics retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getMyReferralsList(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const referrals = await this.referralSvc.getUserReferrals(userId, page, limit);
      this.sendSuccess(res, referrals, 'Referral invitations retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getAdminReferralMetrics(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const metrics = await this.referralSvc.getAdminReferralMetrics();
      this.sendSuccess(res, metrics, 'Admin referral program metrics retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const referralController = new ReferralController();
