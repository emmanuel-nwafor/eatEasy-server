import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { Message } from '../models/Message';
import { IMessage, IPaginatedResult } from '../types';

export class MessageRepository extends BaseRepository<IMessage> {
  constructor() {
    super(Message);
  }

  async findPaginatedByConversation(
    conversationId: string,
    page = 1,
    limit = 50
  ): Promise<IPaginatedResult<IMessage>> {
    const convObjectId = new Types.ObjectId(conversationId);
    const skip = (page - 1) * limit;

    const [messages, total] = await Promise.all([
      this.model
        .find({ conversationId: convObjectId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('senderId', 'name avatar role')
        .lean()
        .exec(),
      this.count({ conversationId: convObjectId }),
    ]);

    return {
      data: (messages as any[]).reverse(), // Chronological display
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async markMessagesAsRead(conversationId: string, recipientUserId: string): Promise<void> {
    const convObjectId = new Types.ObjectId(conversationId);
    const userObjectId = new Types.ObjectId(recipientUserId);

    await this.model.updateMany(
      {
        conversationId: convObjectId,
        senderId: { $ne: userObjectId },
        isRead: false,
      },
      {
        $set: { isRead: true, readAt: new Date() },
      }
    ).exec();
  }
}

export const messageRepository = new MessageRepository();
