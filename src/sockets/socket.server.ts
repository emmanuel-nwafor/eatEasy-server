import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { redisPublisher, redisSubscriber } from '../config/redis';
import { RedisService, redisService } from '../services/redis.service';
import { ChatService, chatService } from '../services/chat.service';
import { CallService, callService } from '../services/call.service';
import { User } from '../models/User';
import { Order } from '../models/Order';
import { IJwtPayload, UserRole } from '../types';

export interface AuthenticatedSocket extends Socket {
  user?: IJwtPayload;
}

export interface ISocketServer {
  initialize(httpServer: HttpServer): SocketIOServer;
  getIO(): SocketIOServer;
  close(): Promise<void>;
}

export class SocketServer implements ISocketServer {
  private io?: SocketIOServer;

  constructor(
    private readonly redis: RedisService = redisService,
    private readonly chat: ChatService = chatService,
    private readonly call: CallService = callService
  ) {}

  public initialize(httpServer: HttpServer): SocketIOServer {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: config.cors.origin,
        credentials: true,
      },
    });

    this.setupRedisAdapter();
    this.setupAuthMiddleware();
    this.setupConnectionPipeline();

    console.log('[SocketServer] Real-time engine successfully initialized');
    return this.io;
  }

  public getIO(): SocketIOServer {
    if (!this.io) {
      throw new Error('SocketServer has not been initialized yet');
    }
    return this.io;
  }

  public async close(): Promise<void> {
    if (this.io) {
      console.log('[SocketServer] Closing active socket connections...');
      await new Promise<void>((resolve) => {
        this.io!.close(() => resolve());
      });
      console.log('[SocketServer] Socket server closed cleanly.');
    }
  }

  private setupRedisAdapter(): void {
    try {
      this.io!.adapter(createAdapter(redisPublisher, redisSubscriber));
      console.log('[SocketServer] Attached Redis Pub/Sub multi-node adapter');
    } catch (err: any) {
      console.warn('[SocketServer] Running without Redis adapter:', err.message);
    }
  }

  private setupAuthMiddleware(): void {
    this.io!.use((socket: AuthenticatedSocket, next) => {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication token required for WebSocket connection'));
      }

      try {
        const decoded = jwt.verify(token, config.jwt.secret) as IJwtPayload;
        socket.user = decoded;
        next();
      } catch {
        next(new Error('Invalid or expired WebSocket authentication token'));
      }
    });
  }

  private setupConnectionPipeline(): void {
    this.io!.on('connection', async (socket: AuthenticatedSocket) => {
      const user = socket.user!;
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

  private registerChatHandlers(socket: AuthenticatedSocket, user: IJwtPayload): void {
    const userId = user.userId;

    socket.on('join_conversation', async (conversationId: string) => {
      try {
        const conversation = await this.chat.getConversationById(conversationId);
        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found' });
          return;
        }

        const isParticipant =
          user.role === UserRole.ADMIN ||
          conversation.participants.some((p) => p.userId.toString() === userId);

        if (!isParticipant) {
          socket.emit('error', { message: 'Unauthorized to join conversation channel' });
          return;
        }

        socket.join(`conversation:${conversationId}`);
      } catch (err: any) {
        socket.emit('error', { message: 'Failed to join conversation channel' });
      }
    });

    socket.on('leave_conversation', (conversationId: string) => {
      socket.leave(`conversation:${conversationId}`);
    });

    socket.on('send_message', async (data: {
      conversationId: string;
      text: string;
      mediaUrl?: string;
      messageType?: any;
    }) => {
      try {
        const message = await this.chat.sendMessage({
          conversationId: data.conversationId,
          senderId: userId,
          senderRole: user.role,
          text: data.text,
          mediaUrl: data.mediaUrl,
          messageType: data.messageType,
        });

        this.io!.to(`conversation:${data.conversationId}`).emit('new_message', message);
      } catch (err: any) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('typing', (data: { conversationId: string; isTyping: boolean }) => {
      socket.to(`conversation:${data.conversationId}`).emit('user_typing', {
        userId,
        isTyping: data.isTyping,
      });
    });
  }

  private registerCallHandlers(socket: AuthenticatedSocket, user: IJwtPayload): void {
    const userId = user.userId;

    socket.on('initiate_call', async (data: {
      receiverId: string;
      receiverRole: UserRole;
      orderId?: string;
      callType?: any;
    }) => {
      try {
        // Prevent caller ID spoofing: Fetch caller's verified name and avatar from database
        const callerUser = await User.findById(userId);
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

        this.io!.to(`user:${data.receiverId}`).emit('incoming_call', {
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
      } catch (err: any) {
        socket.emit('call_error', { message: err.message });
      }
    });

    socket.on('call_response', async (data: {
      callId: string;
      callerId: string;
      response: 'ACCEPT' | 'REJECT';
    }) => {
      try {
        if (data.response === 'ACCEPT') {
          await this.call.acceptCall(data.callId, userId);
          this.io!.to(`user:${data.callerId}`).emit('call_accepted', { callId: data.callId });
        } else {
          await this.call.rejectCall(data.callId, userId);
          this.io!.to(`user:${data.callerId}`).emit('call_rejected', { callId: data.callId });
        }
      } catch (err: any) {
        socket.emit('call_error', { message: err.message });
      }
    });

    socket.on('end_call', async (data: { callId: string; peerId: string }) => {
      try {
        await this.call.endCall(data.callId, userId);
        this.io!.to(`user:${data.peerId}`).emit('call_ended', { callId: data.callId });
      } catch (err: any) {
        socket.emit('call_error', { message: err.message });
      }
    });
  }

  private registerRiderHandlers(socket: AuthenticatedSocket, user: IJwtPayload): void {
    const userId = user.userId;

    socket.on('join_order_tracking', async (orderId: string) => {
      try {
        if (user.role === UserRole.ADMIN) {
          socket.join(`order:${orderId}`);
          return;
        }

        const order = await Order.findById(orderId);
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
      } catch (err: any) {
        socket.emit('error', { message: 'Failed to join order tracking channel' });
      }
    });

    socket.on('rider_location_update', async (data: {
      orderId?: string;
      longitude: number;
      latitude: number;
    }) => {
      if (user.role === UserRole.RIDER) {
        await this.redis.updateRiderLocation(userId, data.longitude, data.latitude);

        if (data.orderId) {
          this.io!.to(`order:${data.orderId}`).emit('rider_position', {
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

export const socketServer = new SocketServer();
