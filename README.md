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
- ✅ Environment-based configuration
- ✅ React hook-like utilities
- ✅ Comprehensive error handling

## Installation

```bash
npm install @adila/api-client
```

## Basic Usage

### Simple API Calls

```typescript
import { api } from '@adila/api-client';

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
import { ApiClient } from '@adila/api-client';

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
import { useApiRequest } from '@adila/api-client';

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
import { apiRequest, ApiClient } from '@adila/api-client';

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
import { ApiClient } from '@adila/api-client';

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

## Configuration

### Environment Variables

The client automatically uses the following environment variables:

- `REACT_APP_API_URL` - Base URL for API requests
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
