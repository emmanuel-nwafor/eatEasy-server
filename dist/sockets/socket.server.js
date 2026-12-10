"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.socketServer = exports.SocketServer = void 0;
const socket_io_1 = require("socket.io");
const redis_adapter_1 = require("@socket.io/redis-adapter");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const redis_1 = require("../config/redis");
const redis_service_1 = require("../services/redis.service");
const chat_service_1 = require("../services/chat.service");
const call_service_1 = require("../services/call.service");
const User_1 = require("../models/User");
const Order_1 = require("../models/Order");
const types_1 = require("../types");
class SocketServer {
    redis;
    chat;
    call;
    io;
    constructor(redis = redis_service_1.redisService, chat = chat_service_1.chatService, call = call_service_1.callService) {
        this.redis = redis;
        this.chat = chat;
        this.call = call;
    }
    initialize(httpServer) {
        this.io = new socket_io_1.Server(httpServer, {
            cors: {
                origin: env_1.config.cors.origin,
                credentials: true,
            },
        });
        this.setupRedisAdapter();
        this.setupAuthMiddleware();
        this.setupConnectionPipeline();
        console.log('[SocketServer] Real-time engine successfully initialized');
        return this.io;
    }
    getIO() {
        if (!this.io) {
            throw new Error('SocketServer has not been initialized yet');
        }
        return this.io;
    }
    async close() {
        if (this.io) {
            console.log('[SocketServer] Closing active socket connections...');
            await new Promise((resolve) => {
                this.io.close(() => resolve());
            });
            console.log('[SocketServer] Socket server closed cleanly.');
        }
    }
    setupRedisAdapter() {
        try {
            this.io.adapter((0, redis_adapter_1.createAdapter)(redis_1.redisPublisher, redis_1.redisSubscriber));
            console.log('[SocketServer] Attached Redis Pub/Sub multi-node adapter');
        }
        catch (err) {
            console.warn('[SocketServer] Running without Redis adapter:', err.message);
        }
    }
    setupAuthMiddleware() {
        this.io.use((socket, next) => {
            const token = socket.handshake.auth?.token ||
                socket.handshake.headers?.authorization?.replace('Bearer ', '');
            if (!token) {
                return next(new Error('Authentication token required for WebSocket connection'));
            }
            try {
                const decoded = jsonwebtoken_1.default.verify(token, env_1.config.jwt.secret);
                socket.user = decoded;
                next();
            }
            catch {
                next(new Error('Invalid or expired WebSocket authentication token'));
            }
        });
    }
    setupConnectionPipeline() {
        this.io.on('connection', async (socket) => {
            const user = socket.user;
            const userId = user.userId;
            console.log(`[SocketServer] Client connected: ${userId} (${user.role})`);
            socket.join(`user:${userId}`);
            await this.redis.setUserOnline(userId);
            this.registerChatHandlers(socket, user);
            this.registerCallHandlers(socket, user);
            this.registerRiderHandlers(socket, user);
            socket.on('disconnect', async () => {
                console.log(`[SocketServer] Client disconnected: ${userId}`);
                await this.redis.setUserOffline(userId);
            });
        });
    }
    registerChatHandlers(socket, user) {
        const userId = user.userId;
        socket.on('join_conversation', async (conversationId) => {
            try {
                const conversation = await this.chat.getConversationById(conversationId);
                if (!conversation) {
                    socket.emit('error', { message: 'Conversation not found' });
                    return;
                }
                const isParticipant = user.role === types_1.UserRole.ADMIN ||
                    conversation.participants.some((p) => p.userId.toString() === userId);
                if (!isParticipant) {
                    socket.emit('error', { message: 'Unauthorized to join conversation channel' });
                    return;
                }
                socket.join(`conversation:${conversationId}`);
            }
            catch (err) {
                socket.emit('error', { message: 'Failed to join conversation channel' });
            }
        });
        socket.on('leave_conversation', (conversationId) => {
            socket.leave(`conversation:${conversationId}`);
        });
        socket.on('send_message', async (data) => {
            try {
                const message = await this.chat.sendMessage({
                    conversationId: data.conversationId,
                    senderId: userId,
                    senderRole: user.role,
                    text: data.text,
                    mediaUrl: data.mediaUrl,
                    messageType: data.messageType,
                });
                this.io.to(`conversation:${data.conversationId}`).emit('new_message', message);
            }
            catch (err) {
                socket.emit('error', { message: err.message });
            }
        });
        socket.on('typing', (data) => {
            socket.to(`conversation:${data.conversationId}`).emit('user_typing', {
                userId,
                isTyping: data.isTyping,
            });
        });
    }
    registerCallHandlers(socket, user) {
        const userId = user.userId;
        socket.on('initiate_call', async (data) => {
            try {
                // Prevent caller ID spoofing: Fetch caller's verified name and avatar from database
                const callerUser = await User_1.User.findById(userId);
                const callerName = callerUser?.name || 'Eat-Easy User';
                const callerAvatar = callerUser?.avatar;
                const result = await this.call.initiateCall({
                    callerId: userId,
                    callerRole: user.role,
                    receiverId: data.receiverId,
                    receiverRole: data.receiverRole,
                    orderId: data.orderId,
                    callType: data.callType,
                });
                socket.emit('call_initiated', {
                    callId: result.session.callId,
                    roomId: result.roomId,
                    token: result.callerToken,
                    appId: result.appId,
                });
                this.io.to(`user:${data.receiverId}`).emit('incoming_call', {
                    callId: result.session.callId,
                    roomId: result.roomId,
                    token: result.receiverToken,
                    appId: result.appId,
                    callerId: userId,
                    callerRole: user.role,
                    callerName,
                    callerAvatar,
                    callType: result.session.callType,
                    orderId: data.orderId,
                });
            }
            catch (err) {
                socket.emit('call_error', { message: err.message });
            }
        });
        socket.on('call_response', async (data) => {
            try {
                if (data.response === 'ACCEPT') {
                    await this.call.acceptCall(data.callId, userId);
                    this.io.to(`user:${data.callerId}`).emit('call_accepted', { callId: data.callId });
                }
                else {
                    await this.call.rejectCall(data.callId, userId);
                    this.io.to(`user:${data.callerId}`).emit('call_rejected', { callId: data.callId });
                }
            }
            catch (err) {
                socket.emit('call_error', { message: err.message });
            }
        });
        socket.on('end_call', async (data) => {
            try {
                await this.call.endCall(data.callId, userId);
                this.io.to(`user:${data.peerId}`).emit('call_ended', { callId: data.callId });
            }
            catch (err) {
                socket.emit('call_error', { message: err.message });
            }
        });
    }
    registerRiderHandlers(socket, user) {
        const userId = user.userId;
        socket.on('join_order_tracking', async (orderId) => {
            try {
                if (user.role === types_1.UserRole.ADMIN) {
                    socket.join(`order:${orderId}`);
                    return;
                }
                const order = await Order_1.Order.findById(orderId);
                if (!order) {
                    socket.emit('error', { message: 'Order not found' });
                    return;
                }
                const isCustomer = order.customerId.toString() === userId;
                const isRider = order.riderId && order.riderId.toString() === userId;
                if (!isCustomer && !isRider) {
                    socket.emit('error', { message: 'Unauthorized to track this order' });
                    return;
                }
                socket.join(`order:${orderId}`);
            }
            catch (err) {
                socket.emit('error', { message: 'Failed to join order tracking channel' });
            }
        });
        socket.on('rider_location_update', async (data) => {
            if (user.role === types_1.UserRole.RIDER) {
                await this.redis.updateRiderLocation(userId, data.longitude, data.latitude);
                if (data.orderId) {
                    this.io.to(`order:${data.orderId}`).emit('rider_position', {
                        riderId: userId,
                        longitude: data.longitude,
                        latitude: data.latitude,
                        timestamp: Date.now(),
                    });
                }
            }
        });
    }
}
exports.SocketServer = SocketServer;
exports.socketServer = new SocketServer();
//# sourceMappingURL=socket.server.js.map