import { BaseStorage } from './base';
import { StorageConfig, StorageErrorCode } from '../types/storage';

export class MemoryStorage extends BaseStorage {
  private storage: Map<string, string> = new Map();

  constructor(config: StorageConfig) {
    super({ ...config, type: 'memory' });
  }

  protected getRawItem(key: string): string | null {
    try {
      return this.storage.get(key) || null;
    } catch (error) {
      throw this.createStorageError('Failed to get item from memory storage', StorageErrorCode.STORAGE_UNAVAILABLE, key, error as Error);
    }
  }

  protected setRawItem(key: string, value: string): void {
    try {
      this.storage.set(key, value);
    } catch (error) {
      throw this.createStorageError('Failed to set item in memory storage', StorageErrorCode.STORAGE_UNAVAILABLE, key, error as Error);
    }
  }

  protected removeRawItem(key: string): void {
    try {
      this.storage.delete(key);
    } catch (error) {
      throw this.createStorageError('Failed to remove item from memory storage', StorageErrorCode.STORAGE_UNAVAILABLE, key, error as Error);
    }
  }

  protected clearRawItems(): void {
    try {
      // Only clear items with our prefix
      const keys = this.getAllRawKeys();
      keys.forEach(key => {
        if (key.startsWith(this.config.prefix)) {
          this.storage.delete(key);
        }
      });
    } catch (error) {
      throw this.createStorageError('Failed to clear memory storage', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  protected getAllRawKeys(): string[] {
    try {
      return Array.from(this.storage.keys());
    } catch (error) {
      throw this.createStorageError('Failed to get memory storage keys', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  protected getRawSize(): number {
    try {
      let totalSize = 0;
      for (const [key, value] of this.storage.entries()) {
        if (key.startsWith(this.config.prefix)) {
          totalSize += key.length + value.length;
        }
      }
      return totalSize;
    } catch (error) {
      throw this.createStorageError('Failed to calculate memory storage size', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  // Override to provide memory storage-specific functionality
  async getRemainingQuota(): Promise<number> {
    try {
      const currentSize = await this.size();
      const maxSize = this.config.maxSize || 10 * 1024 * 1024; // Default 10MB
      return Math.max(0, maxSize - currentSize);
    } catch (error) {
      throw this.createStorageError('Failed to check remaining quota', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  async isAvailable(): Promise<boolean> {
    // Memory storage is always available
    return true;
  }

  // Memory-specific methods
  getMemoryUsage(): { used: number; total: number; percentage: number } {
    const used = this.getRawSize();
    const total = this.config.maxSize || 10 * 1024 * 1024;
    const percentage = (used / total) * 100;
    
    return { used, total, percentage };
  }

  // Override destroy to clear memory
  async destroy(): Promise<void> {
    this.storage.clear();
    await super.destroy();
  }
}