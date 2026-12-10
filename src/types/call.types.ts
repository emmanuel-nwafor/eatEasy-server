import { Types, Document } from 'mongoose';
import { CallStatus, CallType, UserRole } from './common.types';

export interface ICallSession extends Document {
  callId: string;
  roomId: string;
  callerId: Types.ObjectId;
  callerRole: UserRole;
  receiverId: Types.ObjectId;
  receiverRole: UserRole;
  orderId?: Types.ObjectId;
  callType: CallType;
  status: CallStatus;
  startedAt?: Date;
  endedAt?: Date;
  durationSeconds: number;
  zegoToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IInitiateCallInput {
  callerId: string;
  callerRole: UserRole;
  receiverId: string;
  receiverRole: UserRole;
  orderId?: string;
  callType?: CallType;
}

export interface IZegoTokenPayload {
  room_id: string;
  privilege: Record<number, number>;
  stream_id_list?: string[] | null;
  [key: string]: any;
}

export interface IZegoTokenResult {
  token: string;
  roomId: string;
  appId: number;
  expiry: number;
}
