"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageRepository = exports.MessageRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const Message_1 = require("../models/Message");
class MessageRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Message_1.Message);
    }
    async findPaginatedByConversation(conversationId, page = 1, limit = 50) {
        const convObjectId = new mongoose_1.Types.ObjectId(conversationId);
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
            data: messages.reverse(), // Chronological display
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async markMessagesAsRead(conversationId, recipientUserId) {
        const convObjectId = new mongoose_1.Types.ObjectId(conversationId);
        const userObjectId = new mongoose_1.Types.ObjectId(recipientUserId);
        await this.model.updateMany({
            conversationId: convObjectId,
            senderId: { $ne: userObjectId },
            isRead: false,
        }, {
            $set: { isRead: true, readAt: new Date() },
        }).exec();
    }
}
exports.MessageRepository = MessageRepository;
exports.messageRepository = new MessageRepository();
//# sourceMappingURL=message.repository.js.map