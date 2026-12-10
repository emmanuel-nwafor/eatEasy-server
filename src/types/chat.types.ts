import { Types, Document } from 'mongoose';
import { ConversationType, MessageType, UserRole } from './common.types';

export interface IConversationParticipant {
  userId: Types.ObjectId;
  role: UserRole;
  unreadCount: number;
}

export interface IConversationLastMessage {
  text: string;
  senderId: Types.ObjectId;
  timestamp: Date;
}

export interface IConversation extends Document {
  type: ConversationType;
  orderId?: Types.ObjectId;
  participants: IConversationParticipant[];
  lastMessage?: IConversationLastMessage;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderRole: UserRole;
  text: string;
  mediaUrl?: string;
  messageType: MessageType;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ISendMessageInput {
  conversationId: string;
  senderId: string;
  senderRole: UserRole;
  text: string;
  mediaUrl?: string;
  messageType?: MessageType;
}

export interface ICreateConversationInput {
  type: ConversationType;
  orderId?: string;
  participants: { userId: string; role: UserRole }[];
}
