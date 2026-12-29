import { IStorage, StorageOptions, StorageEvent, StorageEventHandler } from '../types/storage';

// Storage Decorators
export class AutoCleanupStorage implements IStorage {
  private cleanupInterval: NodeJS.Timeout | null = null;
  private cleanupIntervalMs: number;

  constructor(
    private storage: IStorage,
    cleanupIntervalMs: number = 60000 // 1 minute default
  ) {
    this.cleanupIntervalMs = cleanupIntervalMs;
    this.startCleanup();
  }

  private startCleanup(): void {
    this.cleanupInterval = setInterval(async () => {
      try {
        await this.storage.cleanup();
      } catch (error) {
        console.error('Auto cleanup failed:', error);
      }
    }, this.cleanupIntervalMs);
  }

  private stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  async set<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    return this.storage.set(key, value, options);
  }

  async get<T>(key: string): Promise<T | null> {
    return this.storage.get<T>(key);
  }

  async remove(key: string): Promise<boolean> {
    return this.storage.remove(key);
  }

  async clear(): Promise<void> {
    return this.storage.clear();
  }

  async has(key: string): Promise<boolean> {
    return this.storage.has(key);
  }

  async keys(): Promise<string[]> {
    return this.storage.keys();
  }

  async size(): Promise<number> {
    return this.storage.size();
  }

  async getStats() {
    return this.storage.getStats();
  }

  on<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.storage.on(eventType, handler);
  }

  off<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.storage.off(eventType, handler);
  }

  async cleanup(): Promise<void> {
    return this.storage.cleanup();
  }

  async destroy(): Promise<void> {
    this.stopCleanup();
    return this.storage.destroy();
  }
}

export class LoggingStorage implements IStorage {
  private logLevel: 'debug' | 'info' | 'warn' | 'error';

  constructor(
    private storage: IStorage,
    logLevel: 'debug' | 'info' | 'warn' | 'error' = 'info'
  ) {
    this.logLevel = logLevel;
  }

  private log(level: string, message: string, ...args: any[]): void {
    const levels = { debug: 0, info: 1, warn: 2, error: 3 };
    const currentLevel = levels[this.logLevel as keyof typeof levels];
    const messageLevel = levels[level as keyof typeof levels];
    
    if (messageLevel >= currentLevel) {
      const logMessage = `[Storage] ${message}`;
      switch (level) {
        case 'debug':
          console.debug(logMessage, ...args);
          break;
        case 'info':
          console.info(logMessage, ...args);
          break;
        case 'warn':
          console.warn(logMessage, ...args);
          break;
        case 'error':
          console.error(logMessage, ...args);
          break;
        default:
          console.log(logMessage, ...args);
      }
    }
  }

  async set<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    this.log('debug', `Setting key: ${key}`, { value, options });
    try {
      await this.storage.set(key, value, options);
      this.log('info', `Successfully set key: ${key}`);
    } catch (error) {
      this.log('error', `Failed to set key: ${key}`, error);
      throw error;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    this.log('debug', `Getting key: ${key}`);
    try {
      const result = await this.storage.get<T>(key);
      this.log('debug', `Retrieved key: ${key}`, { found: result !== null });
      return result;
    } catch (error) {
      this.log('error', `Failed to get key: ${key}`, error);
      throw error;
    }
  }

  async remove(key: string): Promise<boolean> {
    this.log('debug', `Removing key: ${key}`);
    try {
      const result = await this.storage.remove(key);
      this.log('info', `Removed key: ${key}`, { existed: result });
      return result;
    } catch (error) {
      this.log('error', `Failed to remove key: ${key}`, error);
      throw error;
    }
  }

  async clear(): Promise<void> {
    this.log('info', 'Clearing all storage');
    try {
      await this.storage.clear();
      this.log('info', 'Successfully cleared storage');
    } catch (error) {
      this.log('error', 'Failed to clear storage', error);
      throw error;
    }
  }

  async has(key: string): Promise<boolean> {
    this.log('debug', `Checking existence of key: ${key}`);
    try {
      const result = await this.storage.has(key);
      this.log('debug', `Key exists: ${key}`, { exists: result });
      return result;
    } catch (error) {
      this.log('error', `Failed to check key: ${key}`, error);
      throw error;
    }
  }

  async keys(): Promise<string[]> {
    this.log('debug', 'Getting all keys');
    try {
      const result = await this.storage.keys();
      this.log('debug', `Retrieved ${result.length} keys`);
      return result;
    } catch (error) {
      this.log('error', 'Failed to get keys', error);
      throw error;
    }
  }

  async size(): Promise<number> {
    this.log('debug', 'Getting storage size');
    try {
      const result = await this.storage.size();
      this.log('debug', `Storage size: ${result} bytes`);
      return result;
    } catch (error) {
      this.log('error', 'Failed to get storage size', error);
      throw error;
    }
  }

  async getStats() {
    this.log('debug', 'Getting storage stats');
    try {
      const result = await this.storage.getStats();
      this.log('debug', 'Storage stats retrieved', result);
      return result;
    } catch (error) {
      this.log('error', 'Failed to get storage stats', error);
      throw error;
    }
  }

  on<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.log('debug', `Adding event listener: ${eventType}`);
    this.storage.on(eventType, handler);
  }

  off<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.log('debug', `Removing event listener: ${eventType}`);
    this.storage.off(eventType, handler);
  }

  async cleanup(): Promise<void> {
    this.log('info', 'Running cleanup');
    try {
      await this.storage.cleanup();
      this.log('info', 'Cleanup completed');
    } catch (error) {
      this.log('error', 'Cleanup failed', error);
      throw error;
    }
  }

  async destroy(): Promise<void> {
    this.log('info', 'Destroying storage');
    return this.storage.destroy();
  }
}

export class ValidatingStorage implements IStorage {
  constructor(
    private storage: IStorage,
    private validators: {
      key?: (key: string) => boolean;
      value?: (value: any) => boolean;
    }
  ) {}

  private validateKey(key: string): void {
    if (this.validators.key && !this.validators.key(key)) {
      throw new Error(`Invalid key: ${key}`);
    }
  }

  private validateValue(value: any): void {
    if (this.validators.value && !this.validators.value(value)) {
      throw new Error(`Invalid value: ${value}`);
    }
  }

  async set<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    this.validateKey(key);
    this.validateValue(value);
    return this.storage.set(key, value, options);
  }

  async get<T>(key: string): Promise<T | null> {
    this.validateKey(key);
    return this.storage.get<T>(key);
  }

  async remove(key: string): Promise<boolean> {
    this.validateKey(key);
    return this.storage.remove(key);
  }

  async clear(): Promise<void> {
    return this.storage.clear();
  }

  async has(key: string): Promise<boolean> {
    this.validateKey(key);
    return this.storage.has(key);
  }

  async keys(): Promise<string[]> {
    return this.storage.keys();
  }

  async size(): Promise<number> {
    return this.storage.size();
  }

  async getStats() {
    return this.storage.getStats();
  }

  on<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.storage.on(eventType, handler);
  }

  off<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.storage.off(eventType, handler);
  }

  async cleanup(): Promise<void> {
    return this.storage.cleanup();
  }

  async destroy(): Promise<void> {
    return this.storage.destroy();
  }
}

export class RetryStorage implements IStorage {
  constructor(
    private storage: IStorage,
    private maxRetries: number = 3,
    private retryDelay: number = 1000
  ) {}

  private async withRetry<T>(operation: () => Promise<T>): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < this.maxRetries) {
          await new Promise(resolve => setTimeout(resolve, this.retryDelay * (attempt + 1)));
        }
      }
    }
    
    throw lastError!;
  }

  async set<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    return this.withRetry(() => this.storage.set(key, value, options));
  }

  async get<T>(key: string): Promise<T | null> {
    return this.withRetry(() => this.storage.get<T>(key));
  }

  async remove(key: string): Promise<boolean> {
    return this.withRetry(() => this.storage.remove(key));
  }

  async clear(): Promise<void> {
    return this.withRetry(() => this.storage.clear());
  }

  async has(key: string): Promise<boolean> {
    return this.withRetry(() => this.storage.has(key));
  }

  async keys(): Promise<string[]> {
    return this.withRetry(() => this.storage.keys());
  }

  async size(): Promise<number> {
    return this.withRetry(() => this.storage.size());
  }

  async getStats() {
    return this.withRetry(() => this.storage.getStats());
  }

  on<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.storage.on(eventType, handler);
  }

  off<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    this.storage.off(eventType, handler);
  }

  async cleanup(): Promise<void> {
    return this.withRetry(() => this.storage.cleanup());
  }

  async destroy(): Promise<void> {
    return this.storage.destroy();
  }
}

// Validators
export const validators = {
  string: (value: any): boolean => typeof value === 'string',
  number: (value: any): boolean => typeof value === 'number' && !isNaN(value),
  boolean: (value: any): boolean => typeof value === 'boolean',
  object: (value: any): boolean => typeof value === 'object' && value !== null && !Array.isArray(value),
  array: (value: any): boolean => Array.isArray(value),
  nonEmpty: (value: any): boolean => value !== null && value !== undefined && value !== '',
  keyPattern: (pattern: RegExp) => (key: string): boolean => pattern.test(key),
  valueType: (type: string) => (value: any): boolean => typeof value === type,
};

// Storage Decorators Factory
export const storageDecorators = {
  withAutoCleanup: (storage: IStorage, intervalMs?: number) => new AutoCleanupStorage(storage, intervalMs),
  withLogging: (storage: IStorage, logLevel?: 'debug' | 'info' | 'warn' | 'error') => new LoggingStorage(storage, logLevel),
  withValidation: (storage: IStorage, validators: { key?: (key: string) => boolean; value?: (value: any) => boolean }) => new ValidatingStorage(storage, validators),
  withRetry: (storage: IStorage, maxRetries?: number, retryDelay?: number) => new RetryStorage(storage, maxRetries, retryDelay),
};