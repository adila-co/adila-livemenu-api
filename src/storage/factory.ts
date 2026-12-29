import { IStorage, StorageConfig, StorageType, StorageFactoryConfig } from '../types/storage';
import { LocalStorage } from './localStorage';
import { SessionStorage } from './sessionStorage';
import { MemoryStorage } from './memoryStorage';

export class StorageFactory {
  private static instances: Map<string, IStorage> = new Map();
  private static defaultConfig: StorageFactoryConfig = {
    defaultType: 'localStorage',
    defaultConfig: {
      prefix: 'app_',
      encryption: false,
      ttl: 0,
      maxSize: 0,
      compression: false,
    },
    fallbackStorage: 'memory',
  };

  /**
   * Create a storage instance
   */
  static create(config: StorageConfig): IStorage {
    const key = this.getStorageKey(config);
    
    // Return existing instance if available
    if (this.instances.has(key)) {
      return this.instances.get(key)!;
    }

    let storage: IStorage;

    try {
      switch (config.type) {
        case 'localStorage':
          storage = new LocalStorage(config);
          break;
        case 'sessionStorage':
          storage = new SessionStorage(config);
          break;
        case 'memory':
          storage = new MemoryStorage(config);
          break;
        default:
          throw new Error(`Unsupported storage type: ${config.type}`);
      }

      // Test storage availability
      this.testStorageAvailability(storage, config.type);

      this.instances.set(key, storage);
      return storage;
    } catch (error) {
      // Fallback to memory storage if primary storage fails
      if (config.type !== 'memory' && this.defaultConfig.fallbackStorage) {
        console.warn(`Failed to create ${config.type} storage, falling back to memory storage:`, error);
        return this.create({ ...config, type: this.defaultConfig.fallbackStorage });
      }
      throw error;
    }
  }

  /**
   * Get or create a storage instance with default configuration
   */
  static getDefault(type?: StorageType): IStorage {
    const config: StorageConfig = {
      type: type || this.defaultConfig.defaultType!,
      ...this.defaultConfig.defaultConfig,
    };
    return this.create(config);
  }

  /**
   * Create a storage instance for a specific namespace
   */
  static createNamespace(namespace: string, type?: StorageType, options?: Partial<StorageConfig>): IStorage {
    const config: StorageConfig = {
      type: type || this.defaultConfig.defaultType!,
      prefix: `${namespace}_`,
      ...this.defaultConfig.defaultConfig,
      ...options,
    };
    return this.create(config);
  }

  /**
   * Create a secure storage instance with encryption
   */
  static createSecure(encryptionKey: string, type?: StorageType, options?: Partial<StorageConfig>): IStorage {
    const config: StorageConfig = {
      type: type || this.defaultConfig.defaultType!,
      encryption: true,
      encryptionKey,
      ...this.defaultConfig.defaultConfig,
      ...options,
    };
    return this.create(config);
  }

  /**
   * Create a temporary storage instance with TTL
   */
  static createTemporary(ttl: number, type?: StorageType, options?: Partial<StorageConfig>): IStorage {
    const config: StorageConfig = {
      type: type || this.defaultConfig.defaultType!,
      ttl,
      ...this.defaultConfig.defaultConfig,
      ...options,
    };
    return this.create(config);
  }

  /**
   * Create a cache storage instance with compression
   */
  static createCache(type?: StorageType, options?: Partial<StorageConfig>): IStorage {
    const config: StorageConfig = {
      type: type || this.defaultConfig.defaultType!,
      compression: true,
      ttl: 24 * 60 * 60 * 1000, // 24 hours default TTL
      ...this.defaultConfig.defaultConfig,
      ...options,
    };
    return this.create(config);
  }

  /**
   * Get all created storage instances
   */
  static getAllInstances(): Map<string, IStorage> {
    return new Map(this.instances);
  }

  /**
   * Destroy a specific storage instance
   */
  static async destroy(key: string): Promise<void> {
    const instance = this.instances.get(key);
    if (instance) {
      await instance.destroy();
      this.instances.delete(key);
    }
  }

  /**
   * Destroy all storage instances
   */
  static async destroyAll(): Promise<void> {
    const destroyPromises = Array.from(this.instances.values()).map(instance => instance.destroy());
    await Promise.all(destroyPromises);
    this.instances.clear();
  }

  /**
   * Update the default configuration
   */
  static setDefaultConfig(config: Partial<StorageFactoryConfig>): void {
    this.defaultConfig = { ...this.defaultConfig, ...config };
  }

  /**
   * Get the current default configuration
   */
  static getDefaultConfig(): StorageFactoryConfig {
    return { ...this.defaultConfig };
  }

  /**
   * Check if a storage type is available
   */
  static async isStorageAvailable(type: StorageType): Promise<boolean> {
    try {
      const testStorage = this.create({ type, prefix: 'test_' });
      const isAvailable = await (testStorage as any).isAvailable?.() ?? true;
      await testStorage.destroy();
      return isAvailable;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get available storage types
   */
  static async getAvailableStorageTypes(): Promise<StorageType[]> {
    const types: StorageType[] = ['localStorage', 'sessionStorage', 'memory'];
    const availableTypes: StorageType[] = [];

    for (const type of types) {
      if (await this.isStorageAvailable(type)) {
        availableTypes.push(type);
      }
    }

    return availableTypes;
  }

  // Private helper methods
  private static getStorageKey(config: StorageConfig): string {
    return `${config.type}_${config.prefix || 'default'}_${config.encryption ? 'encrypted' : 'plain'}`;
  }

  private static async testStorageAvailability(storage: IStorage, type: StorageType): Promise<void> {
    try {
      // Test basic operations
      await storage.set('_test', 'test');
      const value = await storage.get('_test');
      await storage.remove('_test');
      
      if (value !== 'test') {
        throw new Error('Storage test failed');
      }
    } catch (error) {
      throw new Error(`Storage ${type} is not available: ${error}`);
    }
  }
}

// Convenience functions
export const createStorage = StorageFactory.create.bind(StorageFactory);
export const getDefaultStorage = StorageFactory.getDefault.bind(StorageFactory);
export const createNamespaceStorage = StorageFactory.createNamespace.bind(StorageFactory);
export const createSecureStorage = StorageFactory.createSecure.bind(StorageFactory);
export const createTemporaryStorage = StorageFactory.createTemporary.bind(StorageFactory);
export const createCacheStorage = StorageFactory.createCache.bind(StorageFactory);
