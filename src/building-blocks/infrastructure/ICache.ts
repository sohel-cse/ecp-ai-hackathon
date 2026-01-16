export interface CacheOptions {
  ttl?: number; // Time to live in seconds
}

export interface ICache {
  /**
   * Get a value from the cache
   * @param key The cache key
   * @returns The cached value or null if not found
   */
  get<T>(key: string): Promise<T | null>;

  /**
   * Set a value in the cache
   * @param key The cache key
   * @param value The value to cache
   * @param options Cache options (e.g., TTL)
   */
  set<T>(key: string, value: T, options?: CacheOptions): Promise<void>;

  /**
   * Delete a value from the cache
   * @param key The cache key
   */
  delete(key: string): Promise<void>;

  /**
   * Delete multiple values matching a pattern
   * @param pattern The pattern to match (e.g., "user:*")
   */
  deletePattern(pattern: string): Promise<void>;

  /**
   * Check if a key exists in the cache
   * @param key The cache key
   */
  exists(key: string): Promise<boolean>;

  /**
   * Get or set a value in the cache
   * If the key exists, return the cached value
   * Otherwise, call the factory function, cache the result, and return it
   * @param key The cache key
   * @param factory Function to produce the value if not cached
   * @param options Cache options (e.g., TTL)
   */
  getOrSet<T>(key: string, factory: () => Promise<T>, options?: CacheOptions): Promise<T>;

  /**
   * Clear all cache entries
   */
  clear(): Promise<void>;

  /**
   * Connect to the cache backend
   */
  connect(): Promise<void>;

  /**
   * Disconnect from the cache backend
   */
  disconnect(): Promise<void>;
}
