import http from 'http';
import { App, application } from './app';
import { config } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { SocketServer, socketServer } from './sockets';
import { QueueManager, queueManager } from './queues/queue.manager';

export class Server {
  private httpServer?: http.Server;

  constructor(
    private readonly app: App = application,
    private readonly sockets: SocketServer = socketServer,
    private readonly queues: QueueManager = queueManager
  ) {}

  public async start(): Promise<void> {
    try {
      console.log('[Server] Initializing infrastructure components...');

      // 1. Connect MongoDB
      await connectDatabase();

      // 2. Start HTTP Server
      this.httpServer = http.createServer(this.app.getExpressApp());

      // 3. Attach Real-Time Socket Engine
      this.sockets.initialize(this.httpServer);

      // 4. Initialize Background Queue Workers
      this.queues.initializeWorkers();

      // 5. Start listening
      this.httpServer.listen(config.port, () => {
        console.log('===========================================================');
        console.log(`🚀 Eat-Easy Server online on http://localhost:${config.port}`);
        console.log(`🏗️ Architecture: Object-Oriented (OOP) Layered Repositories`);
        console.log(`📦 Environment: ${config.env}`);
        console.log(`📞 ZegoCloud In-App Calling: Token04 Engine Ready`);
        console.log(`💬 Real-Time In-App Chat: Socket.io + Redis Adapter Ready`);
        console.log(`💰 Ledger & User Wallet: Active`);
        console.log(`⏱️ BullMQ Distributed Queues: Workers Active`);
        console.log('===========================================================');
      });

      this.registerSignalHandlers();
    } catch (error) {
      console.error('[Server] Fatal startup error:', error);
      process.exit(1);
    }
  }

  public async stop(signal: string): Promise<void> {
    console.log(`\n[Server] Received ${signal}. Initiating graceful teardown...`);

    if (this.httpServer) {
      this.httpServer.close(async () => {
        console.log('[Server] HTTP listener closed');

        try {
          await this.sockets.close();
          await this.queues.closeAll();
          await disconnectDatabase();
          console.log('[Server] Graceful teardown completed successfully. Exiting.');
          process.exit(0);
        } catch (err) {
          console.error('[Server] Error during teardown:', err);
          process.exit(1);
        }
      });

      // Force terminate if hanging exceeds 10 seconds
      setTimeout(() => {
        console.error('[Server] Forced shutdown timeout exceeded (10s)');
        process.exit(1);
      }, 10000);
    } else {
      process.exit(0);
    }
  }

  private registerSignalHandlers(): void {
    process.on('SIGTERM', () => this.stop('SIGTERM'));
    process.on('SIGINT', () => this.stop('SIGINT'));
  }
}

export const server = new Server();
server.start();
