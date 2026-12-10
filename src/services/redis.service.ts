import { redisClient } from '../config/redis';

export class RedisService {
  /**
   * Set key-value pair with optional TTL
   */
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await redisClient.set(key, value, 'EX', ttlSeconds);
      } else {
        await redisClient.set(key, value);
      }
    } catch (err: any) {
      console.warn(`[Redis Cache Set Warning] ${key}:`, err.message);
    }
  }

  /**
   * Get value by key
   */
  async get(key: string): Promise<string | null> {
    try {
      return await redisClient.get(key);
    } catch (err: any) {
      console.warn(`[Redis Cache Get Warning] ${key}:`, err.message);
      return null;
    }
  }

  /**
   * Set JSON object
   */
  async setJson(key: string, data: any, ttlSeconds?: number): Promise<void> {
    await this.set(key, JSON.stringify(data), ttlSeconds);
  }

  /**
   * Get JSON object
   */
  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  /**
   * Delete key
   */
  async del(key: string): Promise<void> {
    try {
      await redisClient.del(key);
    } catch (err: any) {
      console.warn(`[Redis Cache Del Warning] ${key}:`, err.message);
    }
  }

  /**
   * User presence tracking
   */
  async setUserOnline(userId: string): Promise<void> {
    const key = `presence:user:${userId}`;
    await this.set(key, 'online', 60); // 60s heartbeat
  }

  async setUserOffline(userId: string): Promise<void> {
    await this.del(`presence:user:${userId}`);
  }

  async isUserOnline(userId: string): Promise<boolean> {
    const status = await this.get(`presence:user:${userId}`);
    return status === 'online';
  }

  /**
   * Store rider location in Redis Geospatial index
   */
  async updateRiderLocation(riderId: string, longitude: number, latitude: number): Promise<void> {
    try {
      await redisClient.geoadd('riders:locations', longitude, latitude, riderId);
      await redisClient.set(`rider:location:${riderId}`, JSON.stringify({ longitude, latitude, updatedAt: Date.now() }), 'EX', 3600);
    } catch (err: any) {
      console.warn(`[Redis GeoAdd Warning] ${riderId}:`, err.message);
    }
  }

  /**
   * Search nearby riders using Redis GEOSEARCH
   */
  async getNearbyRiders(longitude: number, latitude: number, radiusKm = 5): Promise<string[]> {
    try {
      // Redis 6.2+ GEOSEARCH or GEORADIUS
      const riders = await redisClient.georadius(
        'riders:locations',
        longitude,
        latitude,
        radiusKm,
        'km',
        'WITHDIST',
        'ASC'
      );
      if (!Array.isArray(riders)) return [];
      return riders.map((item: any) => (Array.isArray(item) ? item[0] : item));
    } catch (err: any) {
      console.warn('[Redis GeoRadius Warning]:', err.message);
      return [];
    }
  }

  /**
   * Token Blacklisting & Immediate Session Revocation
   */
  async blacklistToken(token: string, ttlSeconds: number): Promise<void> {
    const key = `blacklist:token:${token}`;
    await this.set(key, 'revoked', ttlSeconds);
  }

  async isTokenBlacklisted(token: string): Promise<boolean> {
    const status = await this.get(`blacklist:token:${token}`);
    return status === 'revoked';
  }

  /**
   * Real-time User Account Suspension Cache
   */
  async setUserBlockedInCache(userId: string, isBlocked: boolean): Promise<void> {
    const key = `user:blocked:${userId}`;
    if (isBlocked) {
      await this.set(key, '1', 86400 * 30); // 30 days
    } else {
      await this.del(key);
    }
  }

  async isUserBlockedInCache(userId: string): Promise<boolean> {
    const status = await this.get(`user:blocked:${userId}`);
    return status === '1';
  }

  /**
   * Generic sliding counter for distributed rate limiting
   */
  async incrementRateCounter(key: string, windowSeconds: number): Promise<number> {
    try {
      const current = await redisClient.incr(key);
      if (current === 1) {
        await redisClient.expire(key, windowSeconds);
      }
      return current;
    } catch (err: any) {
      console.warn(`[Redis RateCounter Warning] ${key}:`, err.message);
      return 1;
    }
  }
}

export const redisService = new RedisService();
