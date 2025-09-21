import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { ApiRequest, ApiResponse, ApiError, RequestConfig } from '../types/api';
import { createStructuredError } from '../utils/errorHandler';

export class ApiClient {
  private instance: AxiosInstance;

  constructor(config: RequestConfig = {}) {
    this.instance = axios.create({
      baseURL: config.baseURL || process.env.REACT_APP_API_URL || 'http://localhost:3000/api',
      timeout: config.timeout || 10000,
      headers: {
        'Content-Type': 'application/json',
        ...config.headers,
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor
    this.instance.interceptors.request.use(
      (config) => {
        // Add auth token if available
        const token = localStorage.getItem('authToken');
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
      (error: AxiosError) => {
        // Create structured error using the error handler
        const apiError = createStructuredError(error);

        // Handle specific status codes with global actions
        if (error.response?.status === 401) {
          // Unauthorized - redirect to login
          localStorage.removeItem('authToken');
          // Emit global auth logout event
          window.dispatchEvent(new CustomEvent('auth:logout', { 
            detail: { reason: 'unauthorized', error: apiError } 
          }));
        } else if (error.response?.status === 403) {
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

  // Generic request method
  async request<T = any>(config: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<T> = await this.instance.request<T>(config);
      
      return {
        data: response.data,
        status: response.status,
        message: response.statusText || 'OK',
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
}
