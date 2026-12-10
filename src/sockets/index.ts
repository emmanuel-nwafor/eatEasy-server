import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { socketServer, SocketServer } from './socket.server';

export { socketServer, SocketServer };

export const initSocketServer = (httpServer: HttpServer): SocketIOServer => {
  return socketServer.initialize(httpServer);
};
