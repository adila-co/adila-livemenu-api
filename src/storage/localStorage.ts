import { BaseStorage } from './base';
import { StorageConfig, StorageErrorCode } from '../types/storage';

export class LocalStorage extends BaseStorage {
  constructor(config: StorageConfig) {
    super({ ...config, type: 'localStorage' });
  }

  protected getRawItem(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      throw this.createStorageError('Failed to get item from localStorage', StorageErrorCode.STORAGE_UNAVAILABLE, key, error as Error);
    }
  }

  protected setRawItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      if (error instanceof DOMException && error.code === 22) {
        throw this.createStorageError('Storage quota exceeded', StorageErrorCode.QUOTA_EXCEEDED, key, error as Error);
      }
      throw this.createStorageError('Failed to set item in localStorage', StorageErrorCode.STORAGE_UNAVAILABLE, key, error as Error);
    }
  }

  protected removeRawItem(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      throw this.createStorageError('Failed to remove item from localStorage', StorageErrorCode.STORAGE_UNAVAILABLE, key, error as Error);
    }
  }

  protected clearRawItems(): void {
    try {
      // Only clear items with our prefix
      const keys = this.getAllRawKeys();
      keys.forEach(key => {
        if (key.startsWith(this.config.prefix)) {
          localStorage.removeItem(key);
        }
      });
    } catch (error) {
      throw this.createStorageError('Failed to clear localStorage', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  protected getAllRawKeys(): string[] {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          keys.push(key);
        }
      }
      return keys;
    } catch (error) {
      throw this.createStorageError('Failed to get localStorage keys', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  protected getRawSize(): number {
    try {
      let totalSize = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.config.prefix)) {
          const value = localStorage.getItem(key);
          if (value) {
            totalSize += key.length + value.length;
          }
        }
      }
      return totalSize;
    } catch (error) {
      throw this.createStorageError('Failed to calculate localStorage size', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  // Override to provide localStorage-specific functionality
  async getRemainingQuota(): Promise<number> {
    try {
      // Estimate remaining quota by trying to store a test item
      const testKey = `${this.config.prefix}_quota_test_${Date.now()}`;
      const testValue = 'x'.repeat(1024); // 1KB test data
      
      try {
        localStorage.setItem(testKey, testValue);
        localStorage.removeItem(testKey);
        
        // If successful, estimate based on current usage
        const currentSize = await this.size();
        return Math.max(0, 5 * 1024 * 1024 - currentSize); // Assume 5MB total quota
      } catch (error) {
        return 0; // Quota exceeded
      }
    } catch (error) {
      throw this.createStorageError('Failed to check remaining quota', StorageErrorCode.STORAGE_UNAVAILABLE, undefined, error as Error);
    }
  }

  async isAvailable(): Promise<boolean> {
    try {
      const testKey = `${this.config.prefix}_availability_test`;
      localStorage.setItem(testKey, 'test');
      localStorage.removeItem(testKey);
      return true;
    } catch (error) {
      return false;
    }
  }
}
