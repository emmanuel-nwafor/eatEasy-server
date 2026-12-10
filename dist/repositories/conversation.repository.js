"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.conversationRepository = exports.ConversationRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const Conversation_1 = require("../models/Conversation");
class ConversationRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(Conversation_1.Conversation);
    }
    async findOrCreateBetweenUsers(input) {
        const { type, orderId, participants } = input;
        const participantUserIds = participants.map((p) => new mongoose_1.Types.ObjectId(p.userId));
        let query = {
            type,
            'participants.userId': { $all: participantUserIds },
        };
        if (orderId) {
            query.orderId = new mongoose_1.Types.ObjectId(orderId);
        }
        let conversation = await this.findOne(query);
        if (!conversation) {
            conversation = await this.create({
                type,
                orderId: orderId ? new mongoose_1.Types.ObjectId(orderId) : undefined,
                participants: participants.map((p) => ({
                    userId: new mongoose_1.Types.ObjectId(p.userId),
                    role: p.role,
                    unreadCount: 0,
                })),
            });
        }
        return conversation;
    }
    async findUserConversations(userId) {
        const userObjectId = new mongoose_1.Types.ObjectId(userId);
        return this.model
            .find({ 'participants.userId': userObjectId })
            .populate('participants.userId', 'name avatar role phone')
            .populate('orderId', 'orderNumber orderStatus totalAmount')
            .sort({ updatedAt: -1 })
            .lean()
            .exec();
    }
    async updateLastMessageAndUnread(conversationId, lastMessage, senderId) {
        const conversation = await this.findById(conversationId.toString());
        if (!conversation)
            return;
        conversation.lastMessage = lastMessage;
        conversation.participants.forEach((p) => {
            if (p.userId.toString() !== senderId) {
                p.unreadCount = (p.unreadCount || 0) + 1;
            }
        });
        await conversation.save();
    }
    async resetUnreadCount(conversationId, userId) {
        await this.model.updateOne({ _id: new mongoose_1.Types.ObjectId(conversationId), 'participants.userId': new mongoose_1.Types.ObjectId(userId) }, { $set: { 'participants.$.unreadCount': 0 } }).exec();
    }
}
exports.ConversationRepository = ConversationRepository;
exports.conversationRepository = new ConversationRepository();
//# sourceMappingURL=conversation.repository.js.map