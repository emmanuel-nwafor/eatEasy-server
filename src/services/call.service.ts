import { Types } from 'mongoose';
import { CallSessionRepository, callSessionRepository } from '../repositories/call-session.repository';
import { ZegoService, zegoService } from './zego.service';
import {
  ICallSession,
  IInitiateCallInput,
  IPaginatedResult,
  CallStatus,
  CallType,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface ICallService {
  initiateCall(input: IInitiateCallInput): Promise<{
    session: ICallSession;
    callerToken: string;
    receiverToken: string;
    roomId: string;
    appId: number;
  }>;
  acceptCall(callId: string, userId: string): Promise<ICallSession>;
  rejectCall(callId: string, userId: string): Promise<ICallSession>;
  endCall(callId: string, userId: string): Promise<ICallSession>;
  getCallHistory(userId: string, page?: number, limit?: number): Promise<IPaginatedResult<ICallSession>>;
  getSessionByRoomId(roomId: string): Promise<ICallSession | null>;
}

export class CallService implements ICallService {
  constructor(
    private readonly callRepo: CallSessionRepository = callSessionRepository,
    private readonly zego: ZegoService = zegoService
  ) {}

  public async initiateCall(input: IInitiateCallInput): Promise<{
    session: ICallSession;
    callerToken: string;
    receiverToken: string;
    roomId: string;
    appId: number;
  }> {
    const { callerId, callerRole, receiverId, receiverRole, orderId, callType = CallType.AUDIO } = input;

    const roomId = this.zego.generateRoomId('call');
    const callId = `call_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Generate ZegoCloud Token04 for caller and recipient
    const callerZego = this.zego.generateToken04(callerId, roomId);
    const receiverZego = this.zego.generateToken04(receiverId, roomId);

    const session = await this.callRepo.create({
      callId,
      roomId,
      callerId: new Types.ObjectId(callerId),
      callerRole,
      receiverId: new Types.ObjectId(receiverId),
      receiverRole,
      orderId: orderId ? new Types.ObjectId(orderId) : undefined,
      callType,
      status: CallStatus.INITIATED,
      zegoToken: callerZego.token,
    } as any);

    return {
      session,
      callerToken: callerZego.token,
      receiverToken: receiverZego.token,
      roomId,
      appId: callerZego.appId,
    };
  }

  public async acceptCall(callId: string, userId: string): Promise<ICallSession> {
    const session = await this.callRepo.findByCallId(callId);
    if (!session) {
      throw ApiError.notFound('Call session not found');
    }

    if (session.receiverId.toString() !== userId) {
      throw ApiError.forbidden('Only the designated recipient can accept this call');
    }

    session.status = CallStatus.ACCEPTED;
    session.startedAt = new Date();
    await session.save();

    return session;
  }

  public async rejectCall(callId: string, userId: string): Promise<ICallSession> {
    const session = await this.callRepo.findByCallId(callId);
    if (!session) {
      throw ApiError.notFound('Call session not found');
    }

    session.status = CallStatus.REJECTED;
    session.endedAt = new Date();
    await session.save();

    return session;
  }

  public async endCall(callId: string, userId: string): Promise<ICallSession> {
    const session = await this.callRepo.findByCallId(callId);
    if (!session) {
      throw ApiError.notFound('Call session not found');
    }

    const isParty =
      session.callerId.toString() === userId || session.receiverId.toString() === userId;

    if (!isParty) {
      throw ApiError.forbidden('You are not a participant in this call session');
    }

    const now = new Date();
    session.status = CallStatus.ENDED;
    session.endedAt = now;

    if (session.startedAt) {
      session.durationSeconds = Math.max(
        0,
        Math.floor((now.getTime() - session.startedAt.getTime()) / 1000)
      );
    }

    await session.save();
    return session;
  }

  public async getCallHistory(userId: string, page = 1, limit = 20): Promise<IPaginatedResult<ICallSession>> {
    return this.callRepo.findPaginatedCallsByUser(userId, page, limit);
  }

  public async getSessionByRoomId(roomId: string): Promise<ICallSession | null> {
    return this.callRepo.findByRoomId(roomId);
  }
}

export const callService = new CallService();
