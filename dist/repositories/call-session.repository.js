"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.callSessionRepository = exports.CallSessionRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../core/base.repository");
const CallSession_1 = require("../models/CallSession");
class CallSessionRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(CallSession_1.CallSession);
    }
    async findByCallId(callId) {
        return this.findOne({ callId });
    }
    async findByRoomId(roomId) {
        return this.findOne({ roomId });
    }
    async findPaginatedCallsByUser(userId, page = 1, limit = 20) {
        const userObjectId = new mongoose_1.Types.ObjectId(userId);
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
            data: calls,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
}
exports.CallSessionRepository = CallSessionRepository;
exports.callSessionRepository = new CallSessionRepository();
//# sourceMappingURL=call-session.repository.js.map