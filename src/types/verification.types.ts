import { Types, Document } from 'mongoose';
import { UserRole } from './common.types';

export enum VerificationStatus {
  UNVERIFIED = 'UNVERIFIED',
  PENDING_REVIEW = 'PENDING_REVIEW',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum DocumentType {
  GOVERNMENT_ID = 'GOVERNMENT_ID',
  DRIVERS_LICENSE = 'DRIVERS_LICENSE',
  PASSPORT = 'PASSPORT',
  BUSINESS_REGISTRATION = 'BUSINESS_REGISTRATION',
  VEHICLE_INSURANCE = 'VEHICLE_INSURANCE',
  UTILITY_BILL = 'UTILITY_BILL',
}

export interface IVerificationDocument {
  documentType: DocumentType;
  documentUrl: string;
  publicId: string;
  status: VerificationStatus;
  uploadedAt: Date;
  rejectionReason?: string;
}

export interface IPartnerVerification extends Document {
  userId: Types.ObjectId;
  role: UserRole;
  status: VerificationStatus;
  documents: IVerificationDocument[];
  metamapVerificationId?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISubmitDocumentInput {
  documentType: DocumentType;
  documentUrl: string;
  publicId: string;
}

export interface IReviewVerificationInput {
  status: VerificationStatus.VERIFIED | VerificationStatus.REJECTED;
  rejectionReason?: string;
}

export interface IMetaMapWebhookPayload {
  eventName: string;
  resource?: string;
  status?: string;
  flowId?: string;
  identityId?: string;
  metadata?: Record<string, any>;
}
