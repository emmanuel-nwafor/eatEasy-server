"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.callService = exports.CallService = void 0;
const mongoose_1 = require("mongoose");
const call_session_repository_1 = require("../repositories/call-session.repository");
const zego_service_1 = require("./zego.service");
const types_1 = require("../types");
const api_error_1 = require("../utils/api-error");
class CallService {
    callRepo;
    zego;
    constructor(callRepo = call_session_repository_1.callSessionRepository, zego = zego_service_1.zegoService) {
        this.callRepo = callRepo;
        this.zego = zego;
    }
    async initiateCall(input) {
        const { callerId, callerRole, receiverId, receiverRole, orderId, callType = types_1.CallType.AUDIO } = input;
        const roomId = this.zego.generateRoomId('call');
        const callId = `call_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        // Generate ZegoCloud Token04 for caller and recipient
        const callerZego = this.zego.generateToken04(callerId, roomId);
        const receiverZego = this.zego.generateToken04(receiverId, roomId);
        const session = await this.callRepo.create({
            callId,
            roomId,
            callerId: new mongoose_1.Types.ObjectId(callerId),
            callerRole,
            receiverId: new mongoose_1.Types.ObjectId(receiverId),
            receiverRole,
            orderId: orderId ? new mongoose_1.Types.ObjectId(orderId) : undefined,
            callType,
            status: types_1.CallStatus.INITIATED,
            zegoToken: callerZego.token,
        });
        return {
            session,
            callerToken: callerZego.token,
            receiverToken: receiverZego.token,
            roomId,
            appId: callerZego.appId,
        };
    }
    async acceptCall(callId, userId) {
        const session = await this.callRepo.findByCallId(callId);
        if (!session) {
            throw api_error_1.ApiError.notFound('Call session not found');
        }
        if (session.receiverId.toString() !== userId) {
            throw api_error_1.ApiError.forbidden('Only the designated recipient can accept this call');
        }
        session.status = types_1.CallStatus.ACCEPTED;
        session.startedAt = new Date();
        await session.save();
        return session;
    }
    async rejectCall(callId, userId) {
        const session = await this.callRepo.findByCallId(callId);
        if (!session) {
            throw api_error_1.ApiError.notFound('Call session not found');
        }
        session.status = types_1.CallStatus.REJECTED;
        session.endedAt = new Date();
        await session.save();
        return session;
    }
    async endCall(callId, userId) {
        const session = await this.callRepo.findByCallId(callId);
        if (!session) {
            throw api_error_1.ApiError.notFound('Call session not found');
        }
        const isParty = session.callerId.toString() === userId || session.receiverId.toString() === userId;
        if (!isParty) {
            throw api_error_1.ApiError.forbidden('You are not a participant in this call session');
        }
        const now = new Date();
        session.status = types_1.CallStatus.ENDED;
        session.endedAt = now;
        if (session.startedAt) {
            session.durationSeconds = Math.max(0, Math.floor((now.getTime() - session.startedAt.getTime()) / 1000));
        }
        await session.save();
        return session;
    }
    async getCallHistory(userId, page = 1, limit = 20) {
        return this.callRepo.findPaginatedCallsByUser(userId, page, limit);
    }
    async getSessionByRoomId(roomId) {
        return this.callRepo.findByRoomId(roomId);
    }
}
exports.CallService = CallService;
exports.callService = new CallService();
//# sourceMappingURL=call.service.js.map