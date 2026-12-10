import Redis, { RedisOptions } from 'ioredis';
import { config } from './env';

export const redisOptions: RedisOptions = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password || undefined,
  tls: config.redis.tls ? {} : undefined,
  maxRetriesPerRequest: null, // Required by BullMQ
  enableReadyCheck: false,
  retryStrategy(times) {
    const delay = Math.min(times * 100, 3000);
    return delay;
  },
};

export const createRedisClient = (name = 'default'): Redis => {
  const client = config.redis.url
    ? new Redis(config.redis.url, redisOptions)
    : new Redis(redisOptions);

  client.on('connect', () => {
    console.log(`[Redis:${name}] Connected to Redis server at ${config.redis.host}:${config.redis.port}`);
  });

  client.on('error', (err) => {
    // Avoid noisy crash during dev if local Redis is down
    console.error(`[Redis:${name}] Connection warning:`, err.message);
  });

  return client;
};

// Singleton Redis instances for caching and pub/sub
export const redisClient = createRedisClient('cache');
export const redisPublisher = createRedisClient('pub');
export const redisSubscriber = createRedisClient('sub');
