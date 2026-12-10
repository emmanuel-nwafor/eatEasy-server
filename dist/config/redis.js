"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisSubscriber = exports.redisPublisher = exports.redisClient = exports.createRedisClient = exports.redisOptions = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("./env");
exports.redisOptions = {
    host: env_1.config.redis.host,
    port: env_1.config.redis.port,
    password: env_1.config.redis.password || undefined,
    tls: env_1.config.redis.tls ? {} : undefined,
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: false,
    retryStrategy(times) {
        const delay = Math.min(times * 100, 3000);
        return delay;
    },
};
const createRedisClient = (name = 'default') => {
    const client = env_1.config.redis.url
        ? new ioredis_1.default(env_1.config.redis.url, exports.redisOptions)
        : new ioredis_1.default(exports.redisOptions);
    client.on('connect', () => {
        console.log(`[Redis:${name}] Connected to Redis server at ${env_1.config.redis.host}:${env_1.config.redis.port}`);
    });
    client.on('error', (err) => {
        // Avoid noisy crash during dev if local Redis is down
        console.error(`[Redis:${name}] Connection warning:`, err.message);
    });
    return client;
};
exports.createRedisClient = createRedisClient;
// Singleton Redis instances for caching and pub/sub
exports.redisClient = (0, exports.createRedisClient)('cache');
exports.redisPublisher = (0, exports.createRedisClient)('pub');
exports.redisSubscriber = (0, exports.createRedisClient)('sub');
//# sourceMappingURL=redis.js.map