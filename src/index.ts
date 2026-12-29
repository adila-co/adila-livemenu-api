// Main export file for the API package

// Axios instance - the configured axios instance with interceptors
export { apiClient as axios } from './api/request';

// API Interfaces
export type {
  ApiRequest,
  ApiResponse,
} from './types/api';

// React Hook
export { 
  useApi,
} from './hooks/useApi';

// Socket Client
export { 
  socketClient,
} from './socket/client';

// Additional useful exports (optional)
export { ApiClient } from './api/client';
export { 
  apiRequest, 
  api, 
  apiClient 
} from './api/request';

export { 
  useApiGet,
  useApiPost,
  useApiPut,
  useApiPatch,
  useApiDelete
} from './hooks/useApi';

export {
  useErrorHandler,
  useErrorBoundary
} from './hooks/useErrorHandler';

export { 
  useSocket,
  useSocketEvent
} from './hooks/useSocket';

export { 
  SocketClient,
  getSocketClient,
} from './socket/client';

export type {
  ApiError,
  RequestState,
  RequestConfig,
} from './types/api';

export type {
  SocketEventMap,
  SocketConfig,
  SocketClientInterface,
  SocketEventListener,
  SocketState,
} from './types/socket';

// Storage exports
export {
  StorageFactory,
  LocalStorage,
  SessionStorage,
  MemoryStorage,
  createStorage,
  getDefaultStorage,
  createNamespaceStorage,
  createSecureStorage,
  createTemporaryStorage,
  createCacheStorage,
} from './storage';

export {
  AutoCleanupStorage,
  LoggingStorage,
  ValidatingStorage,
  RetryStorage,
  validators,
  storageDecorators,
} from './storage/utils';

export type {
  IStorage,
  StorageConfig,
  StorageType,
  StorageOptions,
  StorageItem,
  StorageStats,
  StorageEvent,
  StorageEventHandler,
  StorageFactoryConfig,
  StorageError,
  StorageErrorCode,
} from './types/storage';
