import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { CallService, callService } from '../services/call.service';
import { ZegoService, zegoService } from '../services/zego.service';
import { ApiError } from '../utils/api-error';
import { CallType, UserRole } from '../types';

export const initiateCallSchema = z.object({
  receiverId: z.string().min(1, 'Receiver ID is required'),
  receiverRole: z.nativeEnum(UserRole),
  orderId: z.string().optional(),
  callType: z.nativeEnum(CallType).default(CallType.AUDIO),
});

export const callTokenSchema = z.object({
  roomId: z.string().min(1, 'Room ID is required'),
  effectiveTimeInSeconds: z.number().positive().optional(),
});

export const respondCallSchema = z.object({
  response: z.enum(['ACCEPT', 'REJECT']),
});

export class CallController extends BaseController {
  constructor(
    private readonly callSvc: CallService = callService,
    private readonly zegoSvc: ZegoService = zegoService
  ) {
    super();
    this.initiateCall = this.initiateCall.bind(this);
    this.getZegoToken = this.getZegoToken.bind(this);
    this.respondToCall = this.respondToCall.bind(this);
    this.endCall = this.endCall.bind(this);
    this.getCallHistory = this.getCallHistory.bind(this);
  }

  public async initiateCall(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { receiverId, receiverRole, orderId, callType } = req.body;

      const result = await this.callSvc.initiateCall({
        callerId: user.userId,
        callerRole: user.role,
        receiverId,
        receiverRole,
        orderId,
        callType,
      });

      this.sendCreated(
        res,
        {
          session: result.session,
          roomId: result.roomId,
          token: result.callerToken,
          receiverToken: result.receiverToken,
          appId: result.appId,
        },
        'Call initiated with ZegoCloud RTC credentials'
      );
    } catch (error) {
      next(error);
    }
  }

  public async getZegoToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { roomId, effectiveTimeInSeconds } = req.body;

      if (user.role !== UserRole.ADMIN) {
        const session = await this.callSvc.getSessionByRoomId(roomId);
        if (!session) {
          throw ApiError.notFound('Active call session not found for this room');
        }

        const isParticipant =
          session.callerId.toString() === user.userId ||
          session.receiverId.toString() === user.userId;

        if (!isParticipant) {
          throw ApiError.forbidden('You are not authorized to access credentials for this call room');
        }
      }

      const result = this.zegoSvc.generateToken04(user.userId, roomId, effectiveTimeInSeconds);
      this.sendSuccess(res, result, 'ZegoCloud token generated');
    } catch (error) {
      next(error);
    }
  }

  public async respondToCall(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const callId = req.params.callId as string;
      const { response } = req.body;

      let session;
      if (response === 'ACCEPT') {
        session = await this.callSvc.acceptCall(callId, user.userId);
      } else {
        session = await this.callSvc.rejectCall(callId, user.userId);
      }

      this.sendSuccess(res, session, `Call ${response.toLowerCase()}ed`);
    } catch (error) {
      next(error);
    }
  }

  public async endCall(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const callId = req.params.callId as string;

      const session = await this.callSvc.endCall(callId, user.userId);
      this.sendSuccess(res, session, 'Call ended successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getCallHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 20;

      const history = await this.callSvc.getCallHistory(user.userId, page, limit);
      this.sendPaginated(res, history, 'Call history retrieved');
    } catch (error) {
      next(error);
    }
  }
}

export const callController = new CallController();
