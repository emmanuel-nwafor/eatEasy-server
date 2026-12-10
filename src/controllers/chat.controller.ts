import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../core/base.controller';
import { ChatService, chatService } from '../services/chat.service';
import { ConversationType, UserRole } from '../types';

export const startConversationSchema = z.object({
  type: z.nativeEnum(ConversationType),
  recipientId: z.string().min(1, 'Recipient ID is required'),
  recipientRole: z.nativeEnum(UserRole),
  orderId: z.string().optional(),
});

export const sendMessageSchema = z.object({
  text: z.string().min(1, 'Message text cannot be empty'),
  mediaUrl: z.string().optional(),
  messageType: z.enum(['TEXT', 'IMAGE', 'LOCATION']).default('TEXT'),
});

export class ChatController extends BaseController {
  constructor(private readonly chatSvc: ChatService = chatService) {
    super();
    this.startConversation = this.startConversation.bind(this);
    this.getConversations = this.getConversations.bind(this);
    this.getMessages = this.getMessages.bind(this);
    this.sendMessage = this.sendMessage.bind(this);
    this.markAsRead = this.markAsRead.bind(this);
  }

  public async startConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { type, recipientId, recipientRole, orderId } = req.body;

      const conversation = await this.chatSvc.getOrCreateConversation({
        type,
        orderId,
        participants: [
          { userId: user.userId, role: user.role },
          { userId: recipientId, role: recipientRole },
        ],
      });

      this.sendSuccess(res, conversation, 'Conversation ready');
    } catch (error) {
      next(error);
    }
  }

  public async getConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const conversations = await this.chatSvc.getUserConversations(userId);
      this.sendSuccess(res, conversations, 'Conversations retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async getMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const conversationId = req.params.id as string;
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 50;

      const result = await this.chatSvc.getMessages(conversationId, page, limit, user.userId, user.role);
      this.sendPaginated(res, result, 'Messages retrieved');
    } catch (error) {
      next(error);
    }
  }

  public async sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const conversationId = req.params.id as string;
      const { text, mediaUrl, messageType } = req.body;

      const message = await this.chatSvc.sendMessage({
        conversationId,
        senderId: user.userId,
        senderRole: user.role,
        text,
        mediaUrl,
        messageType,
      });

      this.sendCreated(res, message, 'Message sent');
    } catch (error) {
      next(error);
    }
  }

  public async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const conversationId = req.params.id as string;

      await this.chatSvc.markAsRead(conversationId, user.userId);
      this.sendSuccess(res, { success: true }, 'Messages marked as read');
    } catch (error) {
      next(error);
    }
  }
}

export const chatController = new ChatController();
