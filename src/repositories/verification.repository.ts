import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { PartnerVerification } from '../models/PartnerVerification';
import {
  IPartnerVerification,
  IVerificationDocument,
  VerificationStatus,
  UserRole,
  IPaginatedResult,
} from '../types';

export class VerificationRepository extends BaseRepository<IPartnerVerification> {
  constructor() {
    super(PartnerVerification);
  }

  async findByUserId(userId: string | Types.ObjectId): Promise<IPartnerVerification | null> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    return this.findOne({ userId: userObjectId });
  }

  async findByMetaMapId(metamapVerificationId: string): Promise<IPartnerVerification | null> {
    return this.findOne({ metamapVerificationId });
  }

  async addOrUpdateDocument(
    userId: string | Types.ObjectId,
    role: UserRole,
    docData: IVerificationDocument
  ): Promise<IPartnerVerification> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;

    let verification = await this.findByUserId(userObjectId);

    if (!verification) {
      verification = await this.create({
        userId: userObjectId,
        role,
        status: VerificationStatus.PENDING_REVIEW,
        documents: [docData],
      } as any);
      return verification;
    }

    // Replace if documentType already exists, or append
    const existingIndex = verification.documents.findIndex(
      (d) => d.documentType === docData.documentType
    );

    if (existingIndex > -1) {
      verification.documents[existingIndex] = docData;
    } else {
      verification.documents.push(docData);
    }

    verification.status = VerificationStatus.PENDING_REVIEW;
    await verification.save();
    return verification;
  }

  async updateVerificationStatus(
    userId: string | Types.ObjectId,
    status: VerificationStatus,
    adminId?: string | Types.ObjectId,
    rejectionReason?: string
  ): Promise<IPartnerVerification | null> {
    const userObjectId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;

    return this.model
      .findOneAndUpdate(
        { userId: userObjectId },
        {
          $set: {
            status,
            reviewedBy: adminId ? new Types.ObjectId(adminId) : undefined,
            reviewedAt: new Date(),
            rejectionReason: status === VerificationStatus.REJECTED ? rejectionReason : undefined,
          },
        },
        { new: true }
      )
      .exec() as any;
  }

  async findPendingVerifications(page = 1, limit = 20): Promise<IPaginatedResult<IPartnerVerification>> {
    const skip = (page - 1) * limit;

    const [verifications, total] = await Promise.all([
      this.model
        .find({ status: VerificationStatus.PENDING_REVIEW })
        .populate('userId', 'name email phone avatar role')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.count({ status: VerificationStatus.PENDING_REVIEW }),
    ]);

    return {
      data: verifications as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const verificationRepository = new VerificationRepository();
