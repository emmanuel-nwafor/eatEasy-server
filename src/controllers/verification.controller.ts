import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { VerificationService, verificationService } from '../services/verification.service';
import { DocumentType, VerificationStatus } from '../types';

export const submitDocumentSchema = z.object({
  documentType: z.nativeEnum(DocumentType),
  documentUrl: z.string().url('Valid document URL is required'),
  publicId: z.string().min(1, 'Cloudinary publicId is required'),
});

export const reviewPartnerSchema = z.object({
  status: z.enum([VerificationStatus.VERIFIED, VerificationStatus.REJECTED]),
  rejectionReason: z.string().optional(),
});

export class VerificationController extends BaseController {
  constructor(private readonly verifySvc: VerificationService = verificationService) {
    super();
    this.uploadDocument = this.uploadDocument.bind(this);
    this.getStatus = this.getStatus.bind(this);
    this.getPending = this.getPending.bind(this);
    this.reviewPartner = this.reviewPartner.bind(this);
    this.handleMetaMapWebhook = this.handleMetaMapWebhook.bind(this);
  }

  public async uploadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const result = await this.verifySvc.uploadDocument(user.userId, user.role, req.body);
      this.sendCreated(res, result, 'Document submitted for verification review');
    } catch (error) {
      next(error);
    }
  }

  public async getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const status = await this.verifySvc.getVerificationStatus(user.userId);
      this.sendSuccess(res, status || { status: VerificationStatus.UNVERIFIED, documents: [] }, 'Verification status retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getPending(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 20;

      const result = await this.verifySvc.getPendingVerifications(page, limit);
      this.sendPaginated(res, result, 'Pending partner verifications retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async reviewPartner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = req.user!.userId;
      const verificationId = req.params.id as string;

      const result = await this.verifySvc.reviewPartner(verificationId, adminId, req.body);
      this.sendSuccess(res, result, `Partner verification status set to ${req.body.status}`);
    } catch (error) {
      next(error);
    }
  }

  public async handleMetaMapWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signatureHeader = (req.headers['x-signature'] ||
        req.headers['metamap-signature'] ||
        req.headers['authorization']) as string | undefined;
      const result = await this.verifySvc.handleMetaMapWebhook(req.body, signatureHeader);
      this.sendSuccess(res, result, 'MetaMap webhook processed');
    } catch (error) {
      next(error);
    }
  }
}

export const verificationController = new VerificationController();
