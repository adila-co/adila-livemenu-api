// Storage Types for unified data persistence

export type StorageType = 'localStorage' | 'sessionStorage' | 'memory';

export interface StorageConfig {
  type: StorageType;
  prefix?: string; // Prefix for all keys (e.g., 'myapp_')
  encryption?: boolean; // Enable encryption for sensitive data
  encryptionKey?: string; // Custom encryption key
  ttl?: number; // Time to live in milliseconds (0 = no expiration)
  maxSize?: number; // Maximum storage size in bytes
  compression?: boolean; // Enable data compression
}

export interface StorageItem<T = any> {
  value: T;
  timestamp: number;
  ttl?: number; // Item-specific TTL override
  encrypted?: boolean;
  compressed?: boolean;
}

export interface StorageOptions {
  ttl?: number; // Override default TTL for this item
  encrypt?: boolean; // Override default encryption for this item
  compress?: boolean; // Override default compression for this item
}

export interface StorageStats {
  totalKeys: number;
  totalSize: number;
  availableSpace: number;
  oldestItem?: string;
  newestItem?: string;
}

export interface StorageEvent<T = any> {
  type: 'set' | 'get' | 'remove' | 'clear' | 'expired';
  key: string;
  value?: T;
  timestamp: number;
}

export type StorageEventHandler<T = any> = (event: StorageEvent<T>) => void;

// Storage interface that all implementations must follow
export interface IStorage {
  // Basic operations
  set<T>(key: string, value: T, options?: StorageOptions): Promise<void>;
  get<T>(key: string): Promise<T | null>;
  remove(key: string): Promise<boolean>;
  clear(): Promise<void>;
  has(key: string): Promise<boolean>;
  
  // Utility operations
  keys(): Promise<string[]>;
  size(): Promise<number>;
  getStats(): Promise<StorageStats>;
  
  // Event handling
  on<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void;
  off<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void;
  
  // Cleanup
  cleanup(): Promise<void>; // Remove expired items
  destroy(): Promise<void>; // Clean up resources
}

// Storage factory configuration
export interface StorageFactoryConfig {
  defaultType?: StorageType;
  defaultConfig?: Partial<StorageConfig>;
  fallbackStorage?: StorageType; // Fallback when primary storage fails
}

// Error types
export class StorageError extends Error {
  constructor(
    message: string,
    public code: string,
    public key?: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

export enum StorageErrorCode {
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  INVALID_KEY = 'INVALID_KEY',
  INVALID_VALUE = 'INVALID_VALUE',
  ENCRYPTION_FAILED = 'ENCRYPTION_FAILED',
  DECRYPTION_FAILED = 'DECRYPTION_FAILED',
  COMPRESSION_FAILED = 'COMPRESSION_FAILED',
  DECOMPRESSION_FAILED = 'DECOMPRESSION_FAILED',
  STORAGE_UNAVAILABLE = 'STORAGE_UNAVAILABLE',
  ITEM_EXPIRED = 'ITEM_EXPIRED',
  INVALID_CONFIG = 'INVALID_CONFIG'
}
