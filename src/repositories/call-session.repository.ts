import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { CallSession } from '../models/CallSession';
import { ICallSession, IPaginatedResult } from '../types';

export class CallSessionRepository extends BaseRepository<ICallSession> {
  constructor() {
    super(CallSession);
  }

  async findByCallId(callId: string): Promise<ICallSession | null> {
    return this.findOne({ callId });
  }

  async findByRoomId(roomId: string): Promise<ICallSession | null> {
    return this.findOne({ roomId });
  }

  async findPaginatedCallsByUser(
    userId: string,
    page = 1,
    limit = 20
  ): Promise<IPaginatedResult<ICallSession>> {
    const userObjectId = new Types.ObjectId(userId);
    const skip = (page - 1) * limit;

    const query = {
      $or: [{ callerId: userObjectId }, { receiverId: userObjectId }],
    };

    const [calls, total] = await Promise.all([
      this.model
        .find(query)
        .populate('callerId', 'name avatar role phone')
        .populate('receiverId', 'name avatar role phone')
        .populate('orderId', 'orderNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.count(query),
    ]);

    return {
      data: calls as any[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const callSessionRepository = new CallSessionRepository();
