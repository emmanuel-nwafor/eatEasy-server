"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.callController = exports.CallController = exports.respondCallSchema = exports.callTokenSchema = exports.initiateCallSchema = void 0;
const zod_1 = require("zod");
const base_controller_1 = require("../core/base.controller");
const call_service_1 = require("../services/call.service");
const zego_service_1 = require("../services/zego.service");
const api_error_1 = require("../utils/api-error");
const types_1 = require("../types");
exports.initiateCallSchema = zod_1.z.object({
    receiverId: zod_1.z.string().min(1, 'Receiver ID is required'),
    receiverRole: zod_1.z.nativeEnum(types_1.UserRole),
    orderId: zod_1.z.string().optional(),
    callType: zod_1.z.nativeEnum(types_1.CallType).default(types_1.CallType.AUDIO),
});
exports.callTokenSchema = zod_1.z.object({
    roomId: zod_1.z.string().min(1, 'Room ID is required'),
    effectiveTimeInSeconds: zod_1.z.number().positive().optional(),
});
exports.respondCallSchema = zod_1.z.object({
    response: zod_1.z.enum(['ACCEPT', 'REJECT']),
});
class CallController extends base_controller_1.BaseController {
    callSvc;
    zegoSvc;
    constructor(callSvc = call_service_1.callService, zegoSvc = zego_service_1.zegoService) {
        super();
        this.callSvc = callSvc;
        this.zegoSvc = zegoSvc;
        this.initiateCall = this.initiateCall.bind(this);
        this.getZegoToken = this.getZegoToken.bind(this);
        this.respondToCall = this.respondToCall.bind(this);
        this.endCall = this.endCall.bind(this);
        this.getCallHistory = this.getCallHistory.bind(this);
    }
    async initiateCall(req, res, next) {
        try {
            const user = req.user;
            const { receiverId, receiverRole, orderId, callType } = req.body;
            const result = await this.callSvc.initiateCall({
                callerId: user.userId,
                callerRole: user.role,
                receiverId,
                receiverRole,
                orderId,
                callType,
            });
            this.sendCreated(res, {
                session: result.session,
                roomId: result.roomId,
                token: result.callerToken,
                receiverToken: result.receiverToken,
                appId: result.appId,
            }, 'Call initiated with ZegoCloud RTC credentials');
        }
        catch (error) {
            next(error);
        }
    }
    async getZegoToken(req, res, next) {
        try {
            const user = req.user;
            const { roomId, effectiveTimeInSeconds } = req.body;
            if (user.role !== types_1.UserRole.ADMIN) {
                const session = await this.callSvc.getSessionByRoomId(roomId);
                if (!session) {
                    throw api_error_1.ApiError.notFound('Active call session not found for this room');
                }
                const isParticipant = session.callerId.toString() === user.userId ||
                    session.receiverId.toString() === user.userId;
                if (!isParticipant) {
                    throw api_error_1.ApiError.forbidden('You are not authorized to access credentials for this call room');
                }
            }
            const result = this.zegoSvc.generateToken04(user.userId, roomId, effectiveTimeInSeconds);
            this.sendSuccess(res, result, 'ZegoCloud token generated');
        }
        catch (error) {
            next(error);
        }
    }
    async respondToCall(req, res, next) {
        try {
            const user = req.user;
            const callId = req.params.callId;
            const { response } = req.body;
            let session;
            if (response === 'ACCEPT') {
                session = await this.callSvc.acceptCall(callId, user.userId);
            }
            else {
                session = await this.callSvc.rejectCall(callId, user.userId);
            }
            this.sendSuccess(res, session, `Call ${response.toLowerCase()}ed`);
        }
        catch (error) {
            next(error);
        }
    }
    async endCall(req, res, next) {
        try {
            const user = req.user;
            const callId = req.params.callId;
            const session = await this.callSvc.endCall(callId, user.userId);
            this.sendSuccess(res, session, 'Call ended successfully');
        }
        catch (error) {
            next(error);
        }
    }
    async getCallHistory(req, res, next) {
        try {
            const user = req.user;
            const page = parseInt(req.query.page, 10) || 1;
            const limit = parseInt(req.query.limit, 10) || 20;
            const history = await this.callSvc.getCallHistory(user.userId, page, limit);
            this.sendPaginated(res, history, 'Call history retrieved');
        }
        catch (error) {
            next(error);
        }
    }
}
exports.CallController = CallController;
exports.callController = new CallController();
//# sourceMappingURL=call.controller.js.map