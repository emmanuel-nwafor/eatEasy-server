import mongoose, { Schema } from 'mongoose';
import {
  IPartnerVerification,
  IVerificationDocument,
  VerificationStatus,
  DocumentType,
  UserRole,
} from '../types';

const VerificationDocumentSchema = new Schema<IVerificationDocument>(
  {
    documentType: {
      type: String,
      enum: Object.values(DocumentType),
      required: true,
    },
    documentUrl: { type: String, required: true },
    publicId: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(VerificationStatus),
      default: VerificationStatus.PENDING_REVIEW,
    },
    uploadedAt: { type: Date, default: Date.now },
    rejectionReason: { type: String },
  },
  { _id: true }
);

const PartnerVerificationSchema = new Schema<IPartnerVerification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    role: {
      type: String,
      enum: [UserRole.RESTAURANT, UserRole.RIDER],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(VerificationStatus),
      default: VerificationStatus.UNVERIFIED,
      index: true,
    },
    documents: [VerificationDocumentSchema],
    metamapVerificationId: { type: String, index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },
  },
  {
    timestamps: true,
  }
);

PartnerVerificationSchema.index({ status: 1, createdAt: -1 });

export const PartnerVerification = mongoose.model<IPartnerVerification>(
  'PartnerVerification',
  PartnerVerificationSchema
);
