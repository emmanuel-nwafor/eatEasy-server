import mongoose, { Schema } from 'mongoose';
import { ICallSession, CallStatus, CallType, UserRole } from '../types';

const CallSessionSchema = new Schema<ICallSession>(
  {
    callId: { type: String, required: true, unique: true, index: true },
    roomId: { type: String, required: true, index: true },
    callerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    callerRole: { type: String, enum: Object.values(UserRole), required: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    receiverRole: { type: String, enum: Object.values(UserRole), required: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
    callType: {
      type: String,
      enum: Object.values(CallType),
      default: CallType.AUDIO,
    },
    status: {
      type: String,
      enum: Object.values(CallStatus),
      default: CallStatus.INITIATED,
      index: true,
    },
    startedAt: { type: Date },
    endedAt: { type: Date },
    durationSeconds: { type: Number, default: 0 },
    zegoToken: { type: String },
  },
  {
    timestamps: true,
  }
);

CallSessionSchema.index({ callerId: 1, createdAt: -1 });
CallSessionSchema.index({ receiverId: 1, createdAt: -1 });

export const CallSession = mongoose.model<ICallSession>('CallSession', CallSessionSchema);
