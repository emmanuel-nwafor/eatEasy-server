"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisService = exports.RedisService = void 0;
const redis_1 = require("../config/redis");
class RedisService {
    /**
     * Set key-value pair with optional TTL
     */
    async set(key, value, ttlSeconds) {
        try {
            if (ttlSeconds) {
                await redis_1.redisClient.set(key, value, 'EX', ttlSeconds);
            }
            else {
                await redis_1.redisClient.set(key, value);
            }
        }
        catch (err) {
            console.warn(`[Redis Cache Set Warning] ${key}:`, err.message);
        }
    }
    /**
     * Get value by key
     */
    async get(key) {
        try {
            return await redis_1.redisClient.get(key);
        }
        catch (err) {
            console.warn(`[Redis Cache Get Warning] ${key}:`, err.message);
            return null;
        }
    }
    /**
     * Set JSON object
     */
    async setJson(key, data, ttlSeconds) {
        await this.set(key, JSON.stringify(data), ttlSeconds);
    }
    /**
     * Get JSON object
     */
    async getJson(key) {
        const raw = await this.get(key);
        if (!raw)
            return null;
        try {
            return JSON.parse(raw);
        }
        catch {
            return null;
        }
    }
    /**
     * Delete key
     */
    async del(key) {
        try {
            await redis_1.redisClient.del(key);
        }
        catch (err) {
            console.warn(`[Redis Cache Del Warning] ${key}:`, err.message);
        }
    }
    /**
     * User presence tracking
     */
    async setUserOnline(userId) {
        const key = `presence:user:${userId}`;
        await this.set(key, 'online', 60); // 60s heartbeat
    }
    async setUserOffline(userId) {
        await this.del(`presence:user:${userId}`);
    }
    async isUserOnline(userId) {
        const status = await this.get(`presence:user:${userId}`);
        return status === 'online';
    }
    /**
     * Store rider location in Redis Geospatial index
     */
    async updateRiderLocation(riderId, longitude, latitude) {
        try {
            await redis_1.redisClient.geoadd('riders:locations', longitude, latitude, riderId);
            await redis_1.redisClient.set(`rider:location:${riderId}`, JSON.stringify({ longitude, latitude, updatedAt: Date.now() }), 'EX', 3600);
        }
        catch (err) {
            console.warn(`[Redis GeoAdd Warning] ${riderId}:`, err.message);
        }
    }
    /**
     * Search nearby riders using Redis GEOSEARCH
     */
    async getNearbyRiders(longitude, latitude, radiusKm = 5) {
        try {
            // Redis 6.2+ GEOSEARCH or GEORADIUS
            const riders = await redis_1.redisClient.georadius('riders:locations', longitude, latitude, radiusKm, 'km', 'WITHDIST', 'ASC');
            if (!Array.isArray(riders))
                return [];
            return riders.map((item) => (Array.isArray(item) ? item[0] : item));
        }
        catch (err) {
            console.warn('[Redis GeoRadius Warning]:', err.message);
            return [];
        }
    }
    /**
     * Token Blacklisting & Immediate Session Revocation
     */
    async blacklistToken(token, ttlSeconds) {
        const key = `blacklist:token:${token}`;
        await this.set(key, 'revoked', ttlSeconds);
    }
    async isTokenBlacklisted(token) {
        const status = await this.get(`blacklist:token:${token}`);
        return status === 'revoked';
    }
    /**
     * Real-time User Account Suspension Cache
     */
    async setUserBlockedInCache(userId, isBlocked) {
        const key = `user:blocked:${userId}`;
        if (isBlocked) {
            await this.set(key, '1', 86400 * 30); // 30 days
        }
        else {
            await this.del(key);
        }
    }
    async isUserBlockedInCache(userId) {
        const status = await this.get(`user:blocked:${userId}`);
        return status === '1';
    }
    /**
     * Generic sliding counter for distributed rate limiting
     */
    async incrementRateCounter(key, windowSeconds) {
        try {
            const current = await redis_1.redisClient.incr(key);
            if (current === 1) {
                await redis_1.redisClient.expire(key, windowSeconds);
            }
            return current;
        }
        catch (err) {
            console.warn(`[Redis RateCounter Warning] ${key}:`, err.message);
            return 1;
        }
    }
}
exports.RedisService = RedisService;
exports.redisService = new RedisService();
//# sourceMappingURL=redis.service.js.map