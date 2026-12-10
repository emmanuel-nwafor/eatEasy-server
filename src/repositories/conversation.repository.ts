import { Types } from 'mongoose';
import { BaseRepository } from '../core/base.repository';
import { Conversation } from '../models/Conversation';
import { IConversation, ICreateConversationInput } from '../types';

export class ConversationRepository extends BaseRepository<IConversation> {
  constructor() {
    super(Conversation);
  }

  async findOrCreateBetweenUsers(input: ICreateConversationInput): Promise<IConversation> {
    const { type, orderId, participants } = input;
    const participantUserIds = participants.map((p) => new Types.ObjectId(p.userId));

    let query: any = {
      type,
      'participants.userId': { $all: participantUserIds },
    };

    if (orderId) {
      query.orderId = new Types.ObjectId(orderId);
    }

    let conversation = await this.findOne(query);

    if (!conversation) {
      conversation = await this.create({
        type,
        orderId: orderId ? new Types.ObjectId(orderId) : undefined,
        participants: participants.map((p) => ({
          userId: new Types.ObjectId(p.userId),
          role: p.role,
          unreadCount: 0,
        })),
      } as any);
    }

    return conversation;
  }

  async findUserConversations(userId: string): Promise<IConversation[]> {
    const userObjectId = new Types.ObjectId(userId);
    return this.model
      .find({ 'participants.userId': userObjectId })
      .populate('participants.userId', 'name avatar role phone')
      .populate('orderId', 'orderNumber orderStatus totalAmount')
      .sort({ updatedAt: -1 })
      .lean()
      .exec() as any;
  }

  async updateLastMessageAndUnread(
    conversationId: string | Types.ObjectId,
    lastMessage: { text: string; senderId: Types.ObjectId; timestamp: Date },
    senderId: string
  ): Promise<void> {
    const conversation = await this.findById(conversationId.toString());
    if (!conversation) return;

    conversation.lastMessage = lastMessage;
    conversation.participants.forEach((p) => {
      if (p.userId.toString() !== senderId) {
        p.unreadCount = (p.unreadCount || 0) + 1;
      }
    });

    await conversation.save();
  }

  async resetUnreadCount(conversationId: string, userId: string): Promise<void> {
    await this.model.updateOne(
      { _id: new Types.ObjectId(conversationId), 'participants.userId': new Types.ObjectId(userId) },
      { $set: { 'participants.$.unreadCount': 0 } }
    ).exec();
  }
}

export const conversationRepository = new ConversationRepository();
