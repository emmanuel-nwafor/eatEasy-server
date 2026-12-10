"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatService = exports.ChatService = void 0;
const mongoose_1 = require("mongoose");
const conversation_repository_1 = require("../repositories/conversation.repository");
const message_repository_1 = require("../repositories/message.repository");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class ChatService {
    convRepo;
    messageRepo;
    constructor(convRepo = conversation_repository_1.conversationRepository, messageRepo = message_repository_1.messageRepository) {
        this.convRepo = convRepo;
        this.messageRepo = messageRepo;
    }
    async getOrCreateConversation(input) {
        return this.convRepo.findOrCreateBetweenUsers(input);
    }
    async getConversationById(conversationId) {
        return this.convRepo.findById(conversationId);
    }
    async sendMessage(input) {
        const { conversationId, senderId, senderRole, text, mediaUrl, messageType = types_1.MessageType.TEXT } = input;
        const conversation = await this.convRepo.findById(conversationId);
        if (!conversation) {
            throw api_error_1.ApiError.notFound('Conversation not found');
        }
        const isParticipant = conversation.participants.some((p) => p.userId.toString() === senderId.toString());
        if (!isParticipant) {
            throw api_error_1.ApiError.forbidden('You are not authorized to send messages in this conversation');
        }
        const message = await this.messageRepo.create({
            conversationId: new mongoose_1.Types.ObjectId(conversationId),
            senderId: new mongoose_1.Types.ObjectId(senderId),
            senderRole,
            text,
            mediaUrl,
            messageType,
            isRead: false,
        });
        await this.convRepo.updateLastMessageAndUnread(conversationId, {
            text,
            senderId: new mongoose_1.Types.ObjectId(senderId),
            timestamp: new Date(),
        }, senderId);
        return message;
    }
    async getMessages(conversationId, page = 1, limit = 50, requestingUserId, requestingUserRole) {
        if (requestingUserId && requestingUserRole !== 'ADMIN') {
            const conversation = await this.convRepo.findById(conversationId);
            if (!conversation) {
                throw api_error_1.ApiError.notFound('Conversation not found');
            }
            const isParticipant = conversation.participants.some((p) => p.userId.toString() === requestingUserId);
            if (!isParticipant) {
                throw api_error_1.ApiError.forbidden('You are not authorized to view messages in this conversation');
            }
        }
        return this.messageRepo.findPaginatedByConversation(conversationId, page, limit);
    }
    async getUserConversations(userId) {
        return this.convRepo.findUserConversations(userId);
    }
    async markAsRead(conversationId, userId) {
        const conversation = await this.convRepo.findById(conversationId);
        if (!conversation) {
            throw api_error_1.ApiError.notFound('Conversation not found');
        }
        const isParticipant = conversation.participants.some((p) => p.userId.toString() === userId);
        if (!isParticipant) {
            throw api_error_1.ApiError.forbidden('You are not authorized to access this conversation');
        }
        await Promise.all([
            this.messageRepo.markMessagesAsRead(conversationId, userId),
            this.convRepo.resetUnreadCount(conversationId, userId),
        ]);
    }
}
exports.ChatService = ChatService;
exports.chatService = new ChatService();
//# sourceMappingURL=chat.service.js.map