"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatController = exports.ChatController = exports.sendMessageSchema = exports.startConversationSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const chat_service_1 = require("../services/chat.service");
const types_1 = require("../types");
exports.startConversationSchema = zod_1.z.object({
    type: zod_1.z.nativeEnum(types_1.ConversationType),
    recipientId: zod_1.z.string().min(1, 'Recipient ID is required'),
    recipientRole: zod_1.z.nativeEnum(types_1.UserRole),
    orderId: zod_1.z.string().optional(),
});
exports.sendMessageSchema = zod_1.z.object({
    text: zod_1.z.string().min(1, 'Message text cannot be empty'),
    mediaUrl: zod_1.z.string().optional(),
    messageType: zod_1.z.enum(['TEXT', 'IMAGE', 'LOCATION']).default('TEXT'),
});
class ChatController extends base_controller_1.BaseController {
    chatSvc;
    constructor(chatSvc = chat_service_1.chatService) {
        super();
        this.chatSvc = chatSvc;
        this.startConversation = this.startConversation.bind(this);
        this.getConversations = this.getConversations.bind(this);
        this.getMessages = this.getMessages.bind(this);
        this.sendMessage = this.sendMessage.bind(this);
        this.markAsRead = this.markAsRead.bind(this);
    }
    async startConversation(req, res, next) {
        try {
            const user = req.user;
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
        }
        catch (error) {
            next(error);
        }
    }
    async getConversations(req, res, next) {
        try {
            const userId = req.user.userId;
            const conversations = await this.chatSvc.getUserConversations(userId);
            this.sendSuccess(res, conversations, 'Conversations retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async getMessages(req, res, next) {
        try {
            const user = req.user;
            const conversationId = req.params.id;
            const page = parseInt(req.query.page, 10) || 1;
            const limit = parseInt(req.query.limit, 10) || 50;
            const result = await this.chatSvc.getMessages(conversationId, page, limit, user.userId, user.role);
            this.sendPaginated(res, result, 'Messages retrieved');
        }
        catch (error) {
            next(error);
        }
    }
    async sendMessage(req, res, next) {
        try {
            const user = req.user;
            const conversationId = req.params.id;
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
        }
        catch (error) {
            next(error);
        }
    }
    async markAsRead(req, res, next) {
        try {
            const user = req.user;
            const conversationId = req.params.id;
            await this.chatSvc.markAsRead(conversationId, user.userId);
            this.sendSuccess(res, { success: true }, 'Messages marked as read');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.ChatController = ChatController;
exports.chatController = new ChatController();
//# sourceMappingURL=chat.controller.js.map