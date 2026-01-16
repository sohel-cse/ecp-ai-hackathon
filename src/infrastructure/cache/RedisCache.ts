import { createClient, RedisClientType } from 'redis';
import { ICache, CacheOptions } from '../../building-blocks/infrastructure/ICache';

export interface RedisCacheConfig {
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  keyPrefix?: string;
  defaultTtl?: number;
}

export class RedisCache implements ICache {
  private client: RedisClientType | null = null;
  private readonly config: Required<RedisCacheConfig>;

  constructor(config: RedisCacheConfig = {}) {
    this.config = {
      host: config.host || process.env.REDIS_HOST || 'localhost',
      port: config.port || Number(process.env.REDIS_PORT) || 6379,
      username: config.username || process.env.REDIS_USERNAME || 'default',
      password: config.password || process.env.REDIS_PASSWORD || '',
      keyPrefix: config.keyPrefix || '',
      defaultTtl: config.defaultTtl || 3600, // 1 hour default
    };
  }

  async connect(): Promise<void> {
    if (this.client) {
      return;
    }

    this.client = createClient({
      socket: {
        host: this.config.host,
        port: this.config.port,
      },
      username: this.config.username || undefined,
      password: this.config.password || undefined,
    });

    this.client.on('error', (err) => {
      console.error('[RedisCache] Error:', err);
    });

    this.client.on('connect', () => {
      console.log('[RedisCache] Connected to Redis');
    });

    this.client.on('reconnecting', () => {
      console.log('[RedisCache] Reconnecting to Redis...');
    });

    await this.client.connect();
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.client = null;
      console.log('[RedisCache] Disconnected from Redis');
    }
  }

  private getFullKey(key: string): string {
    return this.config.keyPrefix ? `${this.config.keyPrefix}:${key}` : key;
  }

  private ensureConnected(): void {
    if (!this.client) {
      throw new Error('[RedisCache] Not connected. Call connect() first.');
    }
  }

  async get<T>(key: string): Promise<T | null> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    const value = await this.client!.get(fullKey);

    if (value === null) {
      return null;
    }

    try {
      return JSON.parse(value) as T;
    } catch {
      return value as unknown as T;
    }
  }

  async set<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    const ttl = options?.ttl ?? this.config.defaultTtl;

    if (ttl > 0) {
      await this.client!.setEx(fullKey, ttl, serialized);
    } else {
      await this.client!.set(fullKey, serialized);
    }
  }

  async delete(key: string): Promise<void> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    await this.client!.del(fullKey);
  }

  async deletePattern(pattern: string): Promise<void> {
    this.ensureConnected();

    const fullPattern = this.getFullKey(pattern);
    const keys = await this.client!.keys(fullPattern);

    if (keys.length > 0) {
      await this.client!.del(keys);
    }
  }

  async exists(key: string): Promise<boolean> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    const result = await this.client!.exists(fullKey);
    return result === 1;
  }

  async getOrSet<T>(key: string, factory: () => Promise<T>, options?: CacheOptions): Promise<T> {
    const cached = await this.get<T>(key);

    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    await this.set(key, value, options);
    return value;
  }

  async clear(): Promise<void> {
    this.ensureConnected();

    if (this.config.keyPrefix) {
      await this.deletePattern('*');
    } else {
      await this.client!.flushDb();
    }
  }

  // Additional utility methods

  async increment(key: string, by: number = 1): Promise<number> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    return await this.client!.incrBy(fullKey, by);
  }

  async decrement(key: string, by: number = 1): Promise<number> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    return await this.client!.decrBy(fullKey, by);
  }

  async getTtl(key: string): Promise<number> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    return await this.client!.ttl(fullKey);
  }

  async setTtl(key: string, ttl: number): Promise<number> {
    this.ensureConnected();

    const fullKey = this.getFullKey(key);
    return await this.client!.expire(fullKey, ttl);
  }

  async getMultiple<T>(keys: string[]): Promise<Map<string, T | null>> {
    this.ensureConnected();

    const fullKeys = keys.map(k => this.getFullKey(k));
    const values = await this.client!.mGet(fullKeys);

    const result = new Map<string, T | null>();
    keys.forEach((key, index) => {
      const value = values[index];
      if (value === null) {
        result.set(key, null);
      } else {
        try {
          result.set(key, JSON.parse(value) as T);
        } catch {
          result.set(key, value as unknown as T);
        }
      }
    });

    return result;
  }

  async setMultiple<T>(entries: Map<string, T>, options?: CacheOptions): Promise<void> {
    this.ensureConnected();

    const ttl = options?.ttl ?? this.config.defaultTtl;
    const pipeline = this.client!.multi();

    entries.forEach((value, key) => {
      const fullKey = this.getFullKey(key);
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);

      if (ttl > 0) {
        pipeline.setEx(fullKey, ttl, serialized);
      } else {
        pipeline.set(fullKey, serialized);
      }
    });

    await pipeline.exec();
  }
}
