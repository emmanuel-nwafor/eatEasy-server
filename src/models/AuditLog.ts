import mongoose, { Schema } from 'mongoose';
import { IAuditLog, AuditAction } from '../types';

const AuditLogSchema = new Schema<IAuditLog>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    adminName: { type: String, required: true },
    adminEmail: { type: String, required: true },
    action: { type: String, enum: Object.values(AuditAction), required: true, index: true },
    targetEntity: { type: String, required: true, index: true },
    targetId: { type: String, required: true, index: true },
    details: { type: Schema.Types.Mixed, default: {} },
    ipAddress: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

AuditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
