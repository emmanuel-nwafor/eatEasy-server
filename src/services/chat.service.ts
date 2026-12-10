import { Types } from 'mongoose';
import { ConversationRepository, conversationRepository } from '../repositories/conversation.repository';
import { MessageRepository, messageRepository } from '../repositories/message.repository';
import {
  IConversation,
  IMessage,
  ISendMessageInput,
  ICreateConversationInput,
  IPaginatedResult,
  MessageType,
} from '../types';
import { ApiError } from '../utils/api-error';

export interface IChatService {
  getOrCreateConversation(input: ICreateConversationInput): Promise<IConversation>;
  getConversationById(conversationId: string): Promise<IConversation | null>;
  sendMessage(input: ISendMessageInput): Promise<IMessage>;
  getMessages(
    conversationId: string,
    page?: number,
    limit?: number,
    requestingUserId?: string,
    requestingUserRole?: string
  ): Promise<IPaginatedResult<IMessage>>;
  getUserConversations(userId: string): Promise<IConversation[]>;
  markAsRead(conversationId: string, userId: string): Promise<void>;
}

export class ChatService implements IChatService {
  constructor(
    private readonly convRepo: ConversationRepository = conversationRepository,
    private readonly messageRepo: MessageRepository = messageRepository
  ) {}

  public async getOrCreateConversation(input: ICreateConversationInput): Promise<IConversation> {
    return this.convRepo.findOrCreateBetweenUsers(input);
  }

  public async getConversationById(conversationId: string): Promise<IConversation | null> {
    return this.convRepo.findById(conversationId);
  }

  public async sendMessage(input: ISendMessageInput): Promise<IMessage> {
    const { conversationId, senderId, senderRole, text, mediaUrl, messageType = MessageType.TEXT } = input;

    const conversation = await this.convRepo.findById(conversationId);
    if (!conversation) {
      throw ApiError.notFound('Conversation not found');
    }

    const isParticipant = conversation.participants.some(
      (p) => p.userId.toString() === senderId.toString()
    );

    if (!isParticipant) {
      throw ApiError.forbidden('You are not authorized to send messages in this conversation');
    }

    const message = await this.messageRepo.create({
      conversationId: new Types.ObjectId(conversationId),
      senderId: new Types.ObjectId(senderId),
      senderRole,
      text,
      mediaUrl,
      messageType,
      isRead: false,
    } as any);

    await this.convRepo.updateLastMessageAndUnread(
      conversationId,
      {
        text,
        senderId: new Types.ObjectId(senderId),
        timestamp: new Date(),
      },
      senderId
    );

    return message;
  }

  public async getMessages(
    conversationId: string,
    page = 1,
    limit = 50,
    requestingUserId?: string,
    requestingUserRole?: string
  ): Promise<IPaginatedResult<IMessage>> {
    if (requestingUserId && requestingUserRole !== 'ADMIN') {
      const conversation = await this.convRepo.findById(conversationId);
      if (!conversation) {
        throw ApiError.notFound('Conversation not found');
      }

      const isParticipant = conversation.participants.some(
        (p) => p.userId.toString() === requestingUserId
      );

      if (!isParticipant) {
        throw ApiError.forbidden('You are not authorized to view messages in this conversation');
      }
    }

    return this.messageRepo.findPaginatedByConversation(conversationId, page, limit);
  }

  public async getUserConversations(userId: string): Promise<IConversation[]> {
    return this.convRepo.findUserConversations(userId);
  }

  public async markAsRead(conversationId: string, userId: string): Promise<void> {
    const conversation = await this.convRepo.findById(conversationId);
    if (!conversation) {
      throw ApiError.notFound('Conversation not found');
    }

    const isParticipant = conversation.participants.some(
      (p) => p.userId.toString() === userId
    );

    if (!isParticipant) {
      throw ApiError.forbidden('You are not authorized to access this conversation');
    }

    await Promise.all([
      this.messageRepo.markMessagesAsRead(conversationId, userId),
      this.convRepo.resetUnreadCount(conversationId, userId),
    ]);
  }
}

export const chatService = new ChatService();
