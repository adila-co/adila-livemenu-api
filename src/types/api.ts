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
  message: string;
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
}

export type RequestState = 'idle' | 'loading' | 'success' | 'error';

export interface RequestConfig {
  baseURL?: string;
  timeout?: number;
  headers?: Record<string, string>;
}
