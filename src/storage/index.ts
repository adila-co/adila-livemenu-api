// Storage module exports
export * from './base';
export * from './localStorage';
export * from './sessionStorage';
export * from './memoryStorage';
export * from './factory';

// Re-export types
export * from '../types/storage';

// Default exports for convenience
export { StorageFactory as default } from './factory';
export { 
  createStorage,
  getDefaultStorage,
  createNamespaceStorage,
  createSecureStorage,
  createTemporaryStorage,
  createCacheStorage
} from './factory';
