import crypto from 'crypto';
import { Types } from 'mongoose';
import { config } from '../config/env';
import { VerificationRepository, verificationRepository } from '../repositories/verification.repository';
import { UserRepository, userRepository } from '../repositories/user.repository';
import {
  IPartnerVerification,
  ISubmitDocumentInput,
  IReviewVerificationInput,
  IMetaMapWebhookPayload,
  VerificationStatus,
  UserRole,
  IPaginatedResult,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IVerificationService {
  uploadDocument(userId: string, role: UserRole, input: ISubmitDocumentInput): Promise<IPartnerVerification>;
  getVerificationStatus(userId: string): Promise<IPartnerVerification | null>;
  getPendingVerifications(page?: number, limit?: number): Promise<IPaginatedResult<IPartnerVerification>>;
  reviewPartner(
    verificationId: string,
    adminId: string,
    input: IReviewVerificationInput
  ): Promise<IPartnerVerification>;
  handleMetaMapWebhook(payload: IMetaMapWebhookPayload, signatureHeader?: string): Promise<{ handled: boolean; message: string }>;
}

export class VerificationService implements IVerificationService {
  constructor(
    private readonly verifyRepo: VerificationRepository = verificationRepository,
    private readonly userRepo: UserRepository = userRepository
  ) {}

  public async uploadDocument(
    userId: string,
    role: UserRole,
    input: ISubmitDocumentInput
  ): Promise<IPartnerVerification> {
    if (role !== UserRole.RESTAURANT && role !== UserRole.RIDER) {
      throw ApiError.badRequest('Document verification is only required for Restaurant Partners and Delivery Riders');
    }

    const verification = await this.verifyRepo.addOrUpdateDocument(userId, role, {
      documentType: input.documentType,
      documentUrl: input.documentUrl,
      publicId: input.publicId,
      status: VerificationStatus.PENDING_REVIEW,
      uploadedAt: new Date(),
    });

    return verification;
  }

  public async getVerificationStatus(userId: string): Promise<IPartnerVerification | null> {
    return this.verifyRepo.findByUserId(userId);
  }

  public async getPendingVerifications(page = 1, limit = 20): Promise<IPaginatedResult<IPartnerVerification>> {
    return this.verifyRepo.findPendingVerifications(page, limit);
  }

  public async reviewPartner(
    verificationId: string,
    adminId: string,
    input: IReviewVerificationInput
  ): Promise<IPartnerVerification> {
    const verification = await this.verifyRepo.findById(verificationId);
    if (!verification) {
      throw ApiError.notFound('Verification record not found');
    }

    verification.status = input.status;
    verification.reviewedBy = new Types.ObjectId(adminId);
    verification.reviewedAt = new Date();

    if (input.status === VerificationStatus.REJECTED) {
      verification.rejectionReason = input.rejectionReason || 'Documents did not satisfy verification criteria';
    } else {
      verification.rejectionReason = undefined;
      // Mark user as verified
      await this.userRepo.updateById(verification.userId.toString(), {
        $set: { isVerified: true },
      });
    }

    await verification.save();
    return verification;
  }

  /**
   * MetaMap Webhook Handler
   */
  public async handleMetaMapWebhook(
    payload: IMetaMapWebhookPayload,
    signatureHeader?: string
  ): Promise<{ handled: boolean; message: string }> {
    console.log('[MetaMap Webhook Received]', payload.eventName, payload.status);

    if (!signatureHeader) {
      throw ApiError.unauthorized('Missing MetaMap webhook signature header');
    }

    const secret = config.metamap.webhookSecret || config.metamap.clientSecret;
    if (!secret) {
      throw ApiError.internal('MetaMap webhook secret is not configured');
    }

    const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const expectedSignature = crypto.createHmac('sha256', secret).update(payloadString).digest('hex');

    const cleanSig = signatureHeader.replace(/^sha256=/, '').trim();
    const sigBuf = Buffer.from(cleanSig.toLowerCase(), 'utf8');
    const expBuf = Buffer.from(expectedSignature.toLowerCase(), 'utf8');

    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw ApiError.unauthorized('Invalid MetaMap webhook signature');
    }

    const { eventName, status, identityId, metadata } = payload;
    const userId = metadata?.userId;

    if (!userId) {
      return { handled: false, message: 'No userId attached in MetaMap metadata' };
    }

    let verificationStatus: VerificationStatus = VerificationStatus.PENDING_REVIEW;

    if (eventName === 'verification_completed' || status === 'verified') {
      verificationStatus = VerificationStatus.VERIFIED;
      await this.userRepo.updateById(userId, { $set: { isVerified: true } });
    } else if (eventName === 'verification_failed' || status === 'rejected') {
      verificationStatus = VerificationStatus.REJECTED;
    }

    await this.verifyRepo.updateOne(
      { userId: new Types.ObjectId(userId) },
      {
        $set: {
          status: verificationStatus,
          metamapVerificationId: identityId,
          reviewedAt: new Date(),
        },
      }
    );

    return {
      handled: true,
      message: `Partner verification status updated to ${verificationStatus} via MetaMap`,
    };
  }
}

export const verificationService = new VerificationService();
