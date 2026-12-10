"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = exports.Server = void 0;
const http_1 = __importDefault(require("http"));
const app_1 = require("./app");
const env_1 = require("./config/env");
const database_1 = require("./config/database");
const sockets_1 = require("./sockets");
const queue_manager_1 = require("./queues/queue.manager");
class Server {
    app;
    sockets;
    queues;
    httpServer;
    constructor(app = app_1.application, sockets = sockets_1.socketServer, queues = queue_manager_1.queueManager) {
        this.app = app;
        this.sockets = sockets;
        this.queues = queues;
    }
    async start() {
        try {
            console.log('[Server] Initializing infrastructure components...');
            // 1. Connect MongoDB
            await (0, database_1.connectDatabase)();
            // 2. Start HTTP Server
            this.httpServer = http_1.default.createServer(this.app.getExpressApp());
            // 3. Attach Real-Time Socket Engine
            this.sockets.initialize(this.httpServer);
            // 4. Initialize Background Queue Workers
            this.queues.initializeWorkers();
            // 5. Start listening
            this.httpServer.listen(env_1.config.port, () => {
                console.log('===========================================================');
                console.log(`🚀 Eat-Easy Server online on http://localhost:${env_1.config.port}`);
                console.log(`🏗️ Architecture: Object-Oriented (OOP) Layered Repositories`);
                console.log(`📦 Environment: ${env_1.config.env}`);
                console.log(`📞 ZegoCloud In-App Calling: Token04 Engine Ready`);
                console.log(`💬 Real-Time In-App Chat: Socket.io + Redis Adapter Ready`);
                console.log(`💰 Ledger & User Wallet: Active`);
                console.log(`⏱️ BullMQ Distributed Queues: Workers Active`);
                console.log('===========================================================');
            });
            this.registerSignalHandlers();
        }
        catch (error) {
            console.error('[Server] Fatal startup error:', error);
            process.exit(1);
        }
    }
    async stop(signal) {
        console.log(`\n[Server] Received ${signal}. Initiating graceful teardown...`);
        if (this.httpServer) {
            this.httpServer.close(async () => {
                console.log('[Server] HTTP listener closed');
                try {
                    await this.sockets.close();
                    await this.queues.closeAll();
                    await (0, database_1.disconnectDatabase)();
                    console.log('[Server] Graceful teardown completed successfully. Exiting.');
                    process.exit(0);
                }
                catch (err) {
                    console.error('[Server] Error during teardown:', err);
                    process.exit(1);
                }
            });
            // Force terminate if hanging exceeds 10 seconds
            setTimeout(() => {
                console.error('[Server] Forced shutdown timeout exceeded (10s)');
                process.exit(1);
            }, 10000);
        }
        else {
            process.exit(0);
        }
    }
    registerSignalHandlers() {
        process.on('SIGTERM', () => this.stop('SIGTERM'));
        process.on('SIGINT', () => this.stop('SIGINT'));
    }
}
exports.Server = Server;
exports.server = new Server();
exports.server.start();
//# sourceMappingURL=server.js.map