import { Types, Document } from 'mongoose';

export enum AuditAction {
  MANUAL_WALLET_CREDIT = 'MANUAL_WALLET_CREDIT',
  MANUAL_WALLET_DEBIT = 'MANUAL_WALLET_DEBIT',
  USER_BLOCKED = 'USER_BLOCKED',
  USER_UNBLOCKED = 'USER_UNBLOCKED',
  ORDER_FORCE_CANCELLED = 'ORDER_FORCE_CANCELLED',
  RIDER_REASSIGNED = 'RIDER_REASSIGNED',
  KYC_APPROVED = 'KYC_APPROVED',
  KYC_REJECTED = 'KYC_REJECTED',
  SETTINGS_UPDATED = 'SETTINGS_UPDATED',
  PROMO_CREATED = 'PROMO_CREATED',
  PROMO_TOGGLED = 'PROMO_TOGGLED',
  PROMO_DELETED = 'PROMO_DELETED',
}

export interface IAuditLog extends Document {
  adminId: Types.ObjectId;
  adminName: string;
  adminEmail: string;
  action: AuditAction;
  targetEntity: string; // 'User' | 'Order' | 'Restaurant' | 'PlatformSetting' | 'PromoCode'
  targetId: string;
  details: Record<string, any>;
  ipAddress?: string;
  createdAt: Date;
}

export interface IAuditLogFilter {
  adminId?: string;
  action?: AuditAction;
  targetEntity?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}
