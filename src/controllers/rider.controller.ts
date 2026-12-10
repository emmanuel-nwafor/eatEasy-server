import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { RiderService, riderService } from '../services/rider.service';

export const updateLocationSchema = z.object({
  longitude: z.number(),
  latitude: z.number(),
});

export class RiderController extends BaseController {
  constructor(private readonly riderSvc: RiderService = riderService) {
    super();
    this.getOrCreateProfile = this.getOrCreateProfile.bind(this);
    this.updateLocation = this.updateLocation.bind(this);
    this.toggleAvailability = this.toggleAvailability.bind(this);
    this.getAvailableDeliveries = this.getAvailableDeliveries.bind(this);
    this.getRiderEarnings = this.getRiderEarnings.bind(this);
    this.getRiderTripHistory = this.getRiderTripHistory.bind(this);
  }

  public async getOrCreateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const profile = await this.riderSvc.getProfile(userId);
      this.sendSuccess(res, profile, 'Rider profile retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async updateLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { longitude, latitude } = req.body;
      const profile = await this.riderSvc.updateLocation(userId, longitude, latitude);
      this.sendSuccess(res, profile, 'Rider location updated');
    } catch (error) {
      next(error);
    }
  }

  public async toggleAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const isAvailable = await this.riderSvc.toggleAvailability(user.userId, user.role);
      this.sendSuccess(res, { isAvailable }, `Rider is now ${isAvailable ? 'Available' : 'Unavailable'}`);
    } catch (error) {
      next(error);
    }
  }

  public async getAvailableDeliveries(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const deliveries = await this.riderSvc.getAvailableDeliveries();
      this.sendSuccess(res, deliveries, 'Available deliveries retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getRiderEarnings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const summary = await this.riderSvc.getRiderEarningsSummary(userId);
      this.sendSuccess(res, summary, 'Rider earnings summary retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getRiderTripHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const history = await this.riderSvc.getRiderTripHistory(userId, page, limit);
      this.sendPaginated(res, history, 'Rider delivery trip history retrieved');
    } catch (error) {
      next(error);
    }
  }
}

export const riderController = new RiderController();
