import { 
  IStorage, 
  StorageConfig, 
  StorageOptions, 
  StorageItem, 
  StorageEvent, 
  StorageEventHandler, 
  StorageStats, 
  StorageError, 
  StorageErrorCode 
} from '../types/storage';

export abstract class BaseStorage implements IStorage {
  protected config: Required<StorageConfig>;
  protected eventHandlers: Map<string, StorageEventHandler[]> = new Map();
  protected isDestroyed = false;

  constructor(config: StorageConfig) {
    this.config = {
      prefix: '',
      encryption: false,
      encryptionKey: '',
      ttl: 0,
      maxSize: 0,
      compression: false,
      ...config,
    };

    this.validateConfig();
  }

  // Abstract methods that must be implemented by subclasses
  protected abstract getRawItem(key: string): string | null;
  protected abstract setRawItem(key: string, value: string): void;
  protected abstract removeRawItem(key: string): void;
  protected abstract clearRawItems(): void;
  protected abstract getAllRawKeys(): string[];
  protected abstract getRawSize(): number;

  // Public interface implementation
  async set<T>(key: string, value: T, options: StorageOptions = {}): Promise<void> {
    this.validateKey(key);
    this.checkDestroyed();

    try {
      const item: StorageItem<T> = {
        value,
        timestamp: Date.now(),
        ttl: options.ttl ?? this.config.ttl,
        encrypted: options.encrypt ?? this.config.encryption,
        compressed: options.compress ?? this.config.compression,
      };

      let serializedValue = await this.serializeItem(item);
      
      // Apply compression if enabled
      if (item.compressed) {
        serializedValue = await this.compress(serializedValue);
      }

      // Apply encryption if enabled
      if (item.encrypted) {
        serializedValue = await this.encrypt(serializedValue);
      }

      const prefixedKey = this.getPrefixedKey(key);
      this.setRawItem(prefixedKey, serializedValue);

      this.emitEvent('set', key, value);
    } catch (error) {
      throw this.createStorageError('Failed to set item', StorageErrorCode.INVALID_VALUE, key, error as Error);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    this.validateKey(key);
    this.checkDestroyed();

    try {
      const prefixedKey = this.getPrefixedKey(key);
      const rawValue = this.getRawItem(prefixedKey);
      
      if (rawValue === null) {
        return null;
      }

      let processedValue = rawValue;

      // Apply decryption if needed
      if (this.isEncrypted(rawValue)) {
        processedValue = await this.decrypt(processedValue);
      }

      // Apply decompression if needed
      if (this.isCompressed(processedValue)) {
        processedValue = await this.decompress(processedValue);
      }

      const item = await this.deserializeItem<StorageItem<T>>(processedValue);
      
      // Check if item has expired
      if (this.isItemExpired(item)) {
        await this.remove(key);
        this.emitEvent('expired', key);
        return null;
      }

      this.emitEvent('get', key, item.value);
      return item.value;
    } catch (error) {
      throw this.createStorageError('Failed to get item', StorageErrorCode.DECRYPTION_FAILED, key, error as Error);
    }
  }

  async remove(key: string): Promise<boolean> {
    this.validateKey(key);
    this.checkDestroyed();

    try {
      const prefixedKey = this.getPrefixedKey(key);
      const existed = this.getRawItem(prefixedKey) !== null;
      
      if (existed) {
        this.removeRawItem(prefixedKey);
        this.emitEvent('remove', key);
      }
      
      return existed;
    } catch (error) {
      throw this.createStorageError('Failed to remove item', StorageErrorCode.INVALID_KEY, key, error as Error);
    }
  }

  async clear(): Promise<void> {
    this.checkDestroyed();

    try {
      const keys = await this.keys();
      this.clearRawItems();
      
      // Emit remove events for all cleared items
      for (const key of keys) {
        this.emitEvent('remove', key);
      }
    } catch (error) {
      throw this.createStorageError('Failed to clear storage', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  async has(key: string): Promise<boolean> {
    this.validateKey(key);
    this.checkDestroyed();

    try {
      const prefixedKey = this.getPrefixedKey(key);
      return this.getRawItem(prefixedKey) !== null;
    } catch (error) {
      throw this.createStorageError('Failed to check item existence', StorageErrorCode.INVALID_KEY, key, error as Error);
    }
  }

  async keys(): Promise<string[]> {
    this.checkDestroyed();

    try {
      const allKeys = this.getAllRawKeys();
      const prefix = this.config.prefix;
      
      return allKeys
        .filter(key => key.startsWith(prefix))
        .map(key => key.substring(prefix.length));
    } catch (error) {
      throw this.createStorageError('Failed to get keys', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  async size(): Promise<number> {
    this.checkDestroyed();
    return this.getRawSize();
  }

  async getStats(): Promise<StorageStats> {
    this.checkDestroyed();

    try {
      const keys = await this.keys();
      const totalSize = await this.size();
      
      let oldestTimestamp = Infinity;
      let newestTimestamp = 0;
      let oldestKey: string | undefined;
      let newestKey: string | undefined;

      for (const key of keys) {
        const item = await this.get<StorageItem>(key);
        if (item && typeof item === 'object' && 'timestamp' in item) {
          const timestamp = (item as any).timestamp;
          if (timestamp < oldestTimestamp) {
            oldestTimestamp = timestamp;
            oldestKey = key;
          }
          if (timestamp > newestTimestamp) {
            newestTimestamp = timestamp;
            newestKey = key;
          }
        }
      }

      return {
        totalKeys: keys.length,
        totalSize,
        availableSpace: this.config.maxSize > 0 ? this.config.maxSize - totalSize : Infinity,
        oldestItem: oldestKey,
        newestItem: newestKey,
      };
    } catch (error) {
      throw this.createStorageError('Failed to get storage stats', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  on<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, []);
    }
    this.eventHandlers.get(eventType)!.push(handler as StorageEventHandler);
  }

  off<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      const index = handlers.indexOf(handler as StorageEventHandler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  async cleanup(): Promise<void> {
    this.checkDestroyed();

    try {
      const keys = await this.keys();
      const now = Date.now();

      for (const key of keys) {
        const item = await this.get<StorageItem>(key);
        if (item && typeof item === 'object' && 'timestamp' in item && 'ttl' in item) {
          const storageItem = item as StorageItem;
          if (this.isItemExpired(storageItem)) {
            await this.remove(key);
            this.emitEvent('expired', key);
          }
        }
      }
    } catch (error) {
      throw this.createStorageError('Failed to cleanup expired items', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  async destroy(): Promise<void> {
    this.eventHandlers.clear();
    this.isDestroyed = true;
  }

  // Protected helper methods
  protected validateKey(key: string): void {
    if (!key || typeof key !== 'string') {
      throw new StorageError('Key must be a non-empty string', StorageErrorCode.INVALID_KEY, key);
    }
  }

  protected validateConfig(): void {
    if (this.config.encryption && !this.config.encryptionKey) {
      throw new StorageError('Encryption key is required when encryption is enabled', StorageErrorCode.INVALID_CONFIG);
    }
  }

  protected checkDestroyed(): void {
    if (this.isDestroyed) {
      throw new StorageError('Storage instance has been destroyed', StorageErrorCode.STORAGE_UNAVAILABLE);
    }
  }

  protected getPrefixedKey(key: string): string {
    return `${this.config.prefix}${key}`;
  }

  protected isItemExpired(item: StorageItem): boolean {
    if (!item.ttl || item.ttl <= 0) {
      return false;
    }
    return Date.now() - item.timestamp > item.ttl;
  }

  protected async serializeItem<T>(item: StorageItem<T>): Promise<string> {
    try {
      return JSON.stringify(item);
    } catch (error) {
      throw this.createStorageError('Failed to serialize item', StorageErrorCode.INVALID_VALUE, undefined, error as Error);
    }
  }

  protected async deserializeItem<T>(value: string): Promise<T> {
    try {
      return JSON.parse(value);
    } catch (error) {
      throw this.createStorageError('Failed to deserialize item', StorageErrorCode.INVALID_VALUE, undefined, error as Error);
    }
  }

  protected async encrypt(value: string): Promise<string> {
    // Simple base64 encoding for now - in production, use proper encryption
    if (!this.config.encryptionKey) {
      throw new StorageError('Encryption key not provided', StorageErrorCode.ENCRYPTION_FAILED);
    }
    
    try {
      const encoded = btoa(value);
      return `encrypted:${encoded}`;
    } catch (error) {
      throw this.createStorageError('Encryption failed', StorageErrorCode.ENCRYPTION_FAILED, undefined, error as Error);
    }
  }

  protected async decrypt(value: string): Promise<string> {
    if (!value.startsWith('encrypted:')) {
      return value;
    }

    try {
      const encoded = value.substring(10); // Remove 'encrypted:' prefix
      return atob(encoded);
    } catch (error) {
      throw this.createStorageError('Decryption failed', StorageErrorCode.DECRYPTION_FAILED, undefined, error as Error);
    }
  }

  protected isEncrypted(value: string): boolean {
    return value.startsWith('encrypted:');
  }

  protected async compress(value: string): Promise<string> {
    // Simple compression using built-in compression - in production, use proper compression
    try {
      const compressed = btoa(value);
      return `compressed:${compressed}`;
    } catch (error) {
      throw this.createStorageError('Compression failed', StorageErrorCode.COMPRESSION_FAILED, undefined, error as Error);
    }
  }

  protected async decompress(value: string): Promise<string> {
    if (!value.startsWith('compressed:')) {
      return value;
    }

    try {
      const compressed = value.substring(11); // Remove 'compressed:' prefix
      return atob(compressed);
    } catch (error) {
      throw this.createStorageError('Decompression failed', StorageErrorCode.DECOMPRESSION_FAILED, undefined, error as Error);
    }
  }

  protected isCompressed(value: string): boolean {
    return value.startsWith('compressed:');
  }

  protected emitEvent<T>(type: StorageEvent['type'], key: string, value?: T): void {
    const event: StorageEvent<T> = {
      type,
      key,
      value,
      timestamp: Date.now(),
    };

    const handlers = this.eventHandlers.get(type) || [];
    handlers.forEach(handler => {
      try {
        handler(event);
      } catch (error) {
        console.error('Error in storage event handler:', error);
      }
    });
  }

  protected createStorageError(
    message: string, 
    code: StorageErrorCode, 
    key?: string, 
    originalError?: Error
  ): StorageError {
    return new StorageError(message, code, key, originalError);
  }
}
