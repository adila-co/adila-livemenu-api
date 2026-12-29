# API Client Package

A reusable TypeScript axios instance with interceptors, state management, and comprehensive error handling.

## Features

- ✅ TypeScript support with generic types
- ✅ Request/Response interceptors
- ✅ Loading, success, and error state management
- ✅ Authentication token handling
- ✅ **Automatic refresh token flow**
- ✅ **Token expiration management**
- ✅ **Request queuing during token refresh**
- ✅ **Unified storage system** (localStorage, sessionStorage, memory)
- ✅ **Data encryption and compression**
- ✅ **Automatic cleanup and TTL support**
- ✅ Environment-based configuration
- ✅ React hook-like utilities
- ✅ Comprehensive error handling

## Installation

```bash
npm install @pair-collar/api-client
```

## Basic Usage

### Simple API Calls

```typescript
import { api } from '@pair-collar/api-client';

// GET request
const users = await api.get<User[]>('/users');

// POST request
const newUser = await api.post<User>('/users', {
  name: 'John Doe',
  email: 'john@example.com'
});

// PUT request
const updatedUser = await api.put<User>(`/users/${id}`, userData);

// DELETE request
await api.delete(`/users/${id}`);
```

### Using the ApiClient Class

```typescript
import { ApiClient } from '@pair-collar/api-client';

// Create a custom client
const customClient = new ApiClient({
  baseURL: 'https://api.example.com',
  timeout: 5000,
  headers: {
    'X-API-Key': 'your-api-key'
  }
});

// Use the custom client
const data = await api.get('/endpoint', {}, customClient);
```

### State Management

```typescript
import { useApiRequest } from '@pair-collar/api-client';

function MyComponent() {
  const { request, loading, data, error, success } = useApiRequest<User[]>();

  const fetchUsers = async () => {
    try {
      await request(() => api.get<User[]>('/users'));
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  };

  return (
    <div>
      {loading && <div>Loading...</div>}
      {success && data && (
        <ul>
          {data.map(user => (
            <li key={user.id}>{user.name}</li>
          ))}
        </ul>
      )}
      {error && <div>Error: {error.message}</div>}
      <button onClick={fetchUsers}>Fetch Users</button>
    </div>
  );
}
```

### Advanced Usage with Custom Configuration

```typescript
import { apiRequest, ApiClient } from '@pair-collar/api-client';

// Custom request with specific configuration
const result = await apiRequest<ApiResponse>(
  'POST',
  '/upload',
  {
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    timeout: 30000
  }
);

// Using custom client with interceptors
const client = new ApiClient({
  baseURL: 'https://api.example.com',
  headers: {
    'Authorization': 'Bearer token'
  }
});

const data = await client.get<Data>('/protected-endpoint');
```

### Refresh Token Flow

The API client supports automatic token refresh to maintain seamless authentication:

```typescript
import { ApiClient } from '@pair-collar/api-client';

// Configure client with refresh token support
const client = new ApiClient({
  baseURL: 'https://api.example.com',
  refreshTokenConfig: {
    refreshTokenEndpoint: '/auth/refresh',
    refreshTokenKey: 'refreshToken', // localStorage key (default: 'refreshToken')
    accessTokenKey: 'authToken',     // localStorage key (default: 'authToken')
    onTokenRefresh: (tokens) => {
      console.log('Tokens refreshed successfully');
      // Optional: Update UI or perform other actions
    },
    onRefreshFailure: (error) => {
      console.error('Token refresh failed:', error);
      // Optional: Handle refresh failure (e.g., redirect to login)
    },
    retryAttempts: 1 // Number of retry attempts after refresh (default: 1)
  }
});

// Set tokens after login
client.setTokens({
  accessToken: 'your-access-token',
  refreshToken: 'your-refresh-token',
  expiresIn: 3600 // Token expires in 1 hour (optional)
});

// Make authenticated requests - refresh happens automatically
const data = await client.get('/protected-endpoint');
```

#### Setting Up the Shared Client

`api` and the `useApi` hooks use one shared client. Configure it once at startup, before the first request, to give them token refresh too:

```typescript
import { apiClient } from '@pair-collar/api-client';

apiClient.configure({
  baseURL: 'https://api.example.com',
  refreshTokenConfig: {
    refreshTokenEndpoint: '/auth/refresh'
  }
});
```

Without a `refreshTokenConfig`, a 401 is returned as a normal error.

#### Manual Token Management

```typescript
// Check if tokens are available
if (client.hasTokens()) {
  console.log('User is authenticated');
}

// Check if access token is expired
if (client.isTokenExpired()) {
  console.log('Access token is expired');
}

// Manually refresh tokens
try {
  const newTokens = await client.refreshToken();
  console.log('Tokens refreshed:', newTokens);
} catch (error) {
  console.error('Refresh failed:', error);
}

// Clear all tokens (logout)
client.clearTokens();
```

#### Server-Side Requirements

Your server should provide a refresh endpoint that accepts:

**Request:**
```json
POST /auth/refresh
{
  "refreshToken": "your-refresh-token"
}
```

**Response:**
```json
{
  "accessToken": "new-access-token",
  "refreshToken": "new-refresh-token", // Optional for token rotation
  "expiresIn": 3600 // Optional: token expiration in seconds
}
```

### Sockets

All components share one socket connection:

```typescript
import { useSocket, useSocketEvent } from '@pair-collar/api-client';

function App() {
  // Connection failures are reported in state.error
  const { isConnected, state } = useSocket({
    autoConnect: true,
    url: 'https://api.example.com'
  });

  return <Updates />;
}

function Updates() {
  // Starts listening as soon as the shared socket connects
  useSocketEvent('update', (data) => console.log(data));
  return null;
}
```

Outside React, use `await socketClient.connect(url)`.

### Storage System

The library includes a comprehensive storage system that supports multiple storage backends with advanced features:

#### Basic Storage Usage

```typescript
import { createStorage, getDefaultStorage, StorageFactory } from '@pair-collar/api-client';

// Create a basic localStorage instance
const storage = createStorage({
  type: 'localStorage',
  prefix: 'myapp_',
  ttl: 24 * 60 * 60 * 1000, // 24 hours
});

// Set and get data
await storage.set('user', { id: 1, name: 'John' });
const user = await storage.get('user');

// Check if key exists
const hasUser = await storage.has('user');

// Remove data
await storage.remove('user');

// Clear all data
await storage.clear();
```

#### Storage Types

```typescript
import { createStorage } from '@pair-collar/api-client';

// localStorage - persists across browser sessions
const local = createStorage({ type: 'localStorage' });

// sessionStorage - persists only for the current session
const session = createStorage({ type: 'sessionStorage' });

// memory - in-memory storage (useful for testing)
const memory = createStorage({ type: 'memory' });
```

#### Secure Storage with Encryption

```typescript
import { createSecureStorage } from '@pair-collar/api-client';

// Create encrypted storage
const secureStorage = createSecureStorage('your-encryption-key', 'localStorage', {
  prefix: 'secure_',
  ttl: 7 * 24 * 60 * 60 * 1000, // 7 days
});

// All data is automatically encrypted
await secureStorage.set('sensitive', { password: 'secret123' });
const data = await secureStorage.get('sensitive'); // Automatically decrypted
```

#### Namespace Storage

```typescript
import { createNamespaceStorage } from '@pair-collar/api-client';

// Create namespaced storage instances
const userStorage = createNamespaceStorage('user', 'localStorage');
const settingsStorage = createNamespaceStorage('settings', 'localStorage');

// Keys are automatically prefixed
await userStorage.set('profile', userData); // Stored as 'user_profile'
await settingsStorage.set('theme', 'dark'); // Stored as 'settings_theme'
```

#### Temporary Storage with TTL

```typescript
import { createTemporaryStorage } from '@pair-collar/api-client';

// Create temporary storage (items expire after 1 hour)
const tempStorage = createTemporaryStorage(60 * 60 * 1000, 'localStorage');

await tempStorage.set('tempData', { value: 'expires in 1 hour' });

// Items are automatically cleaned up when accessed
const data = await tempStorage.get('tempData'); // null if expired
```

#### Cache Storage with Compression

```typescript
import { createCacheStorage } from '@pair-collar/api-client';

// Create cache storage with compression
const cache = createCacheStorage('localStorage', {
  ttl: 24 * 60 * 60 * 1000, // 24 hours
  maxSize: 10 * 1024 * 1024, // 10MB limit
});

// Large data is automatically compressed
await cache.set('largeData', { /* large object */ });
```

#### Storage Decorators and Utilities

```typescript
import { 
  storageDecorators, 
  validators, 
  AutoCleanupStorage,
  LoggingStorage 
} from '@pair-collar/api-client';

// Add automatic cleanup
const autoCleanupStorage = storageDecorators.withAutoCleanup(storage, 60000); // Clean every minute

// Add logging
const loggingStorage = storageDecorators.withLogging(storage, 'debug');

// Add data validation
const validatedStorage = storageDecorators.withValidation(
  storage, 
  validators.object
);

// Add retry logic
const retryStorage = storageDecorators.withRetry(storage, 3, 1000);
```

#### Storage Events

```typescript
import { createStorage } from '@pair-collar/api-client';

const storage = createStorage({ type: 'localStorage' });

// Listen to storage events
storage.on('set', (event) => {
  console.log(`Item set: ${event.key}`, event.value);
});

storage.on('get', (event) => {
  console.log(`Item retrieved: ${event.key}`);
});

storage.on('remove', (event) => {
  console.log(`Item removed: ${event.key}`);
});

storage.on('expired', (event) => {
  console.log(`Item expired: ${event.key}`);
});
```

#### Storage Statistics

```typescript
import { createStorage } from '@pair-collar/api-client';

const storage = createStorage({ type: 'localStorage' });

// Get storage statistics
const stats = await storage.getStats();
console.log({
  totalKeys: stats.totalKeys,
  totalSize: stats.totalSize,
  availableSpace: stats.availableSpace,
  oldestItem: stats.oldestItem,
  newestItem: stats.newestItem,
});
```

#### Storage Factory

```typescript
import { StorageFactory } from '@pair-collar/api-client';

// Configure default storage settings
StorageFactory.setDefaultConfig({
  defaultType: 'localStorage',
  defaultConfig: {
    prefix: 'myapp_',
    encryption: false,
    ttl: 0,
  },
  fallbackStorage: 'memory',
});

// Get default storage instance
const defaultStorage = StorageFactory.getDefault();

// Check available storage types
const availableTypes = await StorageFactory.getAvailableStorageTypes();
console.log('Available storage types:', availableTypes); // ['localStorage', 'sessionStorage', 'memory']
```

## Types

### ApiRequest<T>

```typescript
interface ApiRequest<T = any> {
  data?: T;
  params?: Record<string, any>;
  headers?: Record<string, string>;
  timeout?: number;
}
```

### ApiResponse<T>

```typescript
interface ApiResponse<T = any> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, any>;
  config?: any;
}
```

### ApiError

```typescript
interface ApiError {
  message: string;
  status?: number;
  code?: string;
  response?: {
    data: any;
    status: number;
    statusText: string;
  };
}
```

### RefreshTokenConfig

```typescript
interface RefreshTokenConfig {
  refreshTokenEndpoint: string;
  refreshTokenKey?: string; // localStorage key for refresh token (default: 'refreshToken')
  accessTokenKey?: string; // localStorage key for access token (default: 'authToken')
  onTokenRefresh?: (tokens: TokenPair) => void;
  onRefreshFailure?: (error: ApiError) => void;
  retryAttempts?: number; // Number of retry attempts for failed requests after refresh (default: 1)
}
```

### TokenPair

```typescript
interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number; // Token expiration time in seconds
}
```

### RefreshTokenResponse

```typescript
interface RefreshTokenResponse {
  accessToken: string;
  refreshToken?: string; // Optional for token rotation
  expiresIn?: number;
}
```

### Storage Types

```typescript
interface StorageConfig {
  type: 'localStorage' | 'sessionStorage' | 'memory';
  prefix?: string; // Prefix for all keys
  encryption?: boolean; // Enable encryption
  encryptionKey?: string; // Custom encryption key
  ttl?: number; // Time to live in milliseconds
  maxSize?: number; // Maximum storage size in bytes
  compression?: boolean; // Enable data compression
}

interface IStorage {
  set<T>(key: string, value: T, options?: StorageOptions): Promise<void>;
  get<T>(key: string): Promise<T | null>;
  remove(key: string): Promise<boolean>;
  clear(): Promise<void>;
  has(key: string): Promise<boolean>;
  keys(): Promise<string[]>;
  size(): Promise<number>;
  getStats(): Promise<StorageStats>;
  on<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void;
  off<T>(eventType: StorageEvent['type'], handler: StorageEventHandler<T>): void;
  cleanup(): Promise<void>;
  destroy(): Promise<void>;
}
```

## Configuration

### Environment Variables

The client automatically uses the following environment variables:

- `REACT_APP_API_URL` - Base URL for API requests
- `REACT_APP_SOCKET_URL` - Default URL for socket connections
- `NODE_ENV` - Environment mode for logging

### Default Configuration

```typescript
{
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
}
```

## Interceptors

### Request Interceptor
- Automatically adds authentication tokens from localStorage
- Logs requests in development mode
- Allows custom header injection

### Response Interceptor
- Handles common error scenarios
- **Automatic token refresh on 401 responses** (when refresh token is configured)
- **Request queuing during token refresh** to prevent race conditions
- Automatic logout on 401 responses when refresh fails
- Logs responses and errors in development mode
- Transforms errors into standardized ApiError format

## Error Handling

The client provides comprehensive error handling:

```typescript
try {
  const data = await api.get<User>('/users/123');
} catch (error) {
  if (error.status === 404) {
    console.log('User not found');
  } else if (error.status === 401) {
    console.log('Unauthorized - redirecting to login');
  } else {
    console.error('Unexpected error:', error.message);
  }
}
```

## License

MIT
