"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.disconnectDatabase = exports.connectDatabase = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("./env");
const connectDatabase = async () => {
    try {
        mongoose_1.default.set('strictQuery', true);
        await mongoose_1.default.connect(env_1.config.mongo.uri);
        console.log(`[MongoDB] Connected successfully to database: ${mongoose_1.default.connection.name}`);
    }
    catch (error) {
        console.error('[MongoDB] Connection error:', error);
        // In production we may want to exit, but in dev we log and retry or let caller handle
        if (env_1.config.isProduction) {
            process.exit(1);
        }
    }
    mongoose_1.default.connection.on('disconnected', () => {
        console.warn('[MongoDB] Disconnected. Attempting reconnection...');
    });
    mongoose_1.default.connection.on('error', (err) => {
        console.error('[MongoDB] Connection error event:', err);
    });
};
exports.connectDatabase = connectDatabase;
const disconnectDatabase = async () => {
    await mongoose_1.default.disconnect();
    console.log('[MongoDB] Disconnected gracefully');
};
exports.disconnectDatabase = disconnectDatabase;
//# sourceMappingURL=database.js.map