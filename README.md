# API Client Package

A reusable TypeScript axios instance with interceptors, state management, and comprehensive error handling.

## Features

- ✅ TypeScript support with generic types
- ✅ Request/Response interceptors
- ✅ Loading, success, and error state management
- ✅ Authentication token handling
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
- Automatic logout on 401 responses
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
