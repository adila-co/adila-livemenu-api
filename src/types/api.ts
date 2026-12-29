// API Types for reusable axios instance

export interface ApiRequest<T = any> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url?: string;
  data?: T;
  params?: Record<string, any>;
  headers?: Record<string, string>;
  timeout?: number;
}

export interface ApiResponse<T = any> {
  data: T;
  status: number;
  statusText: string;
  message: string;
  headers: Record<string, any>;
  error?: string;
}

export interface ApiError {
  data: any;
  status: number;
  message: string;
  error?: string;
  code?: string;
  timestamp?: string;
  path?: string;
  response?: {
    data: any;
    status: number;
    statusText: string;
  };
}

export type RequestState = 'idle' | 'loading' | 'success' | 'error';

export interface RequestConfig {
  baseURL?: string;
  timeout?: number;
  headers?: Record<string, string>;
  refreshTokenConfig?: RefreshTokenConfig;
}

export interface RefreshTokenConfig {
  refreshTokenEndpoint: string;
  refreshTokenKey?: string; // localStorage key for refresh token (default: 'refreshToken')
  accessTokenKey?: string; // localStorage key for access token (default: 'authToken')
  onTokenRefresh?: (tokens: TokenPair) => void;
  onRefreshFailure?: (error: ApiError) => void;
  retryAttempts?: number; // Number of retry attempts for failed requests after refresh (default: 1)
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number; // Token expiration time in seconds
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken?: string; // Optional for token rotation
  expiresIn?: number;
}
