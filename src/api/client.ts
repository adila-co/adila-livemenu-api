import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { ApiRequest, ApiResponse, ApiError, RequestConfig, RefreshTokenResponse } from '../types/api';
import { createStructuredError } from '../utils/errorHandler';
import { TokenManager } from '../utils/tokenManager';

export class ApiClient {
  private instance: AxiosInstance;
  private tokenManager?: TokenManager;
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (value: any) => void;
    reject: (error: any) => void;
  }> = [];

  constructor(config: RequestConfig = {}) {
    this.instance = axios.create({
      baseURL: config.baseURL || process.env.REACT_APP_API_URL || 'http://localhost:3000/api',
      timeout: config.timeout || 10000,
      headers: {
        'Content-Type': 'application/json',
        ...config.headers,
      },
    });

    // Initialize token manager if refresh token config is provided
    if (config.refreshTokenConfig) {
      this.tokenManager = new TokenManager(config.refreshTokenConfig);
    }

    this.setupInterceptors();
  }

  /**
   * Update the settings of an existing client. Lets an app set up the shared
   * `apiClient`, which `api` and the `useApi` hooks use, once at startup.
   */
  configure(config: RequestConfig): void {
    if (config.baseURL !== undefined) {
      this.instance.defaults.baseURL = config.baseURL;
    }
    if (config.timeout !== undefined) {
      this.instance.defaults.timeout = config.timeout;
    }
    if (config.headers) {
      Object.assign(this.instance.defaults.headers, config.headers);
    }
    if (config.refreshTokenConfig) {
      this.tokenManager = new TokenManager(config.refreshTokenConfig);
    }
  }

  private setupInterceptors(): void {
    // Request interceptor
    this.instance.interceptors.request.use(
      (config) => {
        // Add auth token if available
        const token = this.tokenManager?.getAccessToken() || localStorage.getItem('authToken');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // Log request in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`);
        }

        return config;
      },
      (error) => {
        console.error('Request interceptor error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.instance.interceptors.response.use(
      (response: AxiosResponse) => {
        // Log response in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`✅ API Response: ${response.status} ${response.config.url}`);
        }

        return response;
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

        // Handle 401 errors with refresh token logic
        if (error.response?.status === 401 && this.tokenManager && !originalRequest._retry) {
          // Check if we have a refresh token
          if (!this.tokenManager.hasValidRefreshToken()) {
            return this.handleAuthFailure(error);
          }

          // If we're already refreshing, queue this request
          if (this.isRefreshing) {
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject });
            }).then(() => {
              return this.instance(originalRequest);
            }).catch(err => {
              return Promise.reject(err);
            });
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const newTokens = await this.refreshAccessToken();
            this.processQueue(null, newTokens);
            return this.instance(originalRequest);
          } catch (refreshError) {
            this.processQueue(refreshError, null);
            return this.handleAuthFailure(error);
          } finally {
            this.isRefreshing = false;
          }
        }

        // Create structured error using the error handler
        const apiError = createStructuredError(error);

        // Handle other specific status codes with global actions
        if (error.response?.status === 403) {
          // Forbidden - emit global access denied event
          window.dispatchEvent(new CustomEvent('auth:access-denied', { 
            detail: { error: apiError } 
          }));
        } else if (error.response?.status === 429) {
          // Rate limited - emit global rate limit event
          window.dispatchEvent(new CustomEvent('api:rate-limited', { 
            detail: { error: apiError } 
          }));
        }

        return Promise.reject(apiError);
      }
    );
  }

  /**
   * Refresh the access token using the refresh token
   */
  private async refreshAccessToken(): Promise<RefreshTokenResponse> {
    if (!this.tokenManager) {
      throw new Error('Token manager not initialized');
    }

    const refreshToken = this.tokenManager.getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    try {
      const response = await axios.post<RefreshTokenResponse>(
        this.tokenManager.getRefreshEndpoint(),
        { refreshToken },
        {
          baseURL: this.instance.defaults.baseURL,
          timeout: this.instance.defaults.timeout,
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      const tokenData = response.data;
      
      // Update tokens in storage
      this.tokenManager.setTokens({
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken || refreshToken, // Use new refresh token or keep the old one
        expiresIn: tokenData.expiresIn,
      });

      return tokenData;
    } catch (error) {
      this.tokenManager.handleRefreshFailure(error);
      throw error;
    }
  }

  /**
   * Process the queue of failed requests after token refresh
   */
  private processQueue(error: any, token: RefreshTokenResponse | null): void {
    this.failedQueue.forEach(({ resolve, reject }) => {
      if (error) {
        reject(error);
      } else {
        resolve(token);
      }
    });
    
    this.failedQueue = [];
  }

  /**
   * Handle authentication failure (logout user)
   */
  private handleAuthFailure(error: AxiosError): Promise<never> {
    // Clear tokens
    if (this.tokenManager) {
      this.tokenManager.clearTokens();
    } else {
      localStorage.removeItem('authToken');
    }

    // Create structured error
    const apiError = createStructuredError(error);

    // Emit global auth logout event
    window.dispatchEvent(new CustomEvent('auth:logout', { 
      detail: { reason: 'unauthorized', error: apiError } 
    }));

    return Promise.reject(apiError);
  }

  // Generic request method
  async request<T = any>(config: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<T> = await this.instance.request<T>(config);
      
      return {
        data: response.data,
        status: response.status,
        statusText: response.statusText || 'OK',
        message: response.statusText || 'OK',
        headers: response.headers,
      };
    } catch (error) {
      throw error as ApiError;
    }
  }

  // Convenience methods
  async get<T = any>(url: string, config?: Partial<ApiRequest>): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'GET',
      url,
      params: config?.params,
      headers: config?.headers,
      timeout: config?.timeout,
    });
  }

  async post<T = any>(url: string, data?: any, config?: Partial<ApiRequest>): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'POST',
      url,
      data,
      params: config?.params,
      headers: config?.headers,
      timeout: config?.timeout,
    });
  }

  async put<T = any>(url: string, data?: any, config?: Partial<ApiRequest>): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'PUT',
      url,
      data,
      params: config?.params,
      headers: config?.headers,
      timeout: config?.timeout,
    });
  }

  async patch<T = any>(url: string, data?: any, config?: Partial<ApiRequest>): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'PATCH',
      url,
      data,
      params: config?.params,
      headers: config?.headers,
      timeout: config?.timeout,
    });
  }

  async delete<T = any>(url: string, config?: Partial<ApiRequest>): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'DELETE',
      url,
      params: config?.params,
      headers: config?.headers,
      timeout: config?.timeout,
    });
  }

  // Get the underlying axios instance if needed
  getInstance(): AxiosInstance {
    return this.instance;
  }

  // Token management methods
  /**
   * Set tokens manually (useful for login)
   */
  setTokens(tokens: { accessToken: string; refreshToken: string; expiresIn?: number }): void {
    if (this.tokenManager) {
      this.tokenManager.setTokens(tokens);
    } else {
      localStorage.setItem('authToken', tokens.accessToken);
      localStorage.setItem('refreshToken', tokens.refreshToken);
      if (tokens.expiresIn) {
        const expirationTime = Date.now() + (tokens.expiresIn * 1000);
        localStorage.setItem('authToken_expires', expirationTime.toString());
      }
    }
  }

  /**
   * Clear all tokens (useful for logout)
   */
  clearTokens(): void {
    if (this.tokenManager) {
      this.tokenManager.clearTokens();
    } else {
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('authToken_expires');
    }
  }

  /**
   * Check if tokens are available
   */
  hasTokens(): boolean {
    if (this.tokenManager) {
      return this.tokenManager.getAccessToken() !== null;
    }
    return localStorage.getItem('authToken') !== null;
  }

  /**
   * Check if access token is expired
   */
  isTokenExpired(): boolean {
    if (this.tokenManager) {
      return this.tokenManager.isTokenExpired();
    }
    
    const expirationTime = localStorage.getItem('authToken_expires');
    if (!expirationTime) {
      return false; // No expiration time set, assume not expired
    }
    
    return Date.now() >= parseInt(expirationTime, 10);
  }

  /**
   * Manually refresh the access token
   */
  async refreshToken(): Promise<RefreshTokenResponse> {
    if (!this.tokenManager) {
      throw new Error('Token manager not initialized. Please configure refreshTokenConfig.');
    }
    
    return this.refreshAccessToken();
  }
}