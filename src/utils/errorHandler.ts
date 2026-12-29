import { AxiosError } from 'axios';
import { ApiError } from '../types/api';
import { 
  getUserFriendlyMessage, 
  getErrorCategory, 
  ErrorCategory,
  NETWORK_ERROR_MESSAGES 
} from './errorMessages';

// Custom error classes for different error types
export class ApiClientError extends Error {
  public readonly status: number;
  public readonly category: ErrorCategory;
  public readonly data: any;
  public readonly timestamp: string;

  constructor(status: number, message: string, data?: any) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.category = getErrorCategory(status);
    this.data = data;
    this.timestamp = new Date().toISOString();
  }
}

export class ApiServerError extends Error {
  public readonly status: number;
  public readonly category: ErrorCategory;
  public readonly data: any;
  public readonly timestamp: string;

  constructor(status: number, message: string, data?: any) {
    super(message);
    this.name = 'ApiServerError';
    this.status = status;
    this.category = getErrorCategory(status);
    this.data = data;
    this.timestamp = new Date().toISOString();
  }
}

export class ApiNetworkError extends Error {
  public readonly code?: string;
  public readonly category: ErrorCategory;
  public readonly timestamp: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ApiNetworkError';
    this.code = code;
    this.category = ErrorCategory.NETWORK_ERROR;
    this.timestamp = new Date().toISOString();
  }
}

export class ApiTimeoutError extends Error {
  public readonly category: ErrorCategory;
  public readonly timestamp: string;

  constructor(message: string) {
    super(message);
    this.name = 'ApiTimeoutError';
    this.category = ErrorCategory.TIMEOUT_ERROR;
    this.timestamp = new Date().toISOString();
  }
}

// Main error handler function
export function handleApiError(error: AxiosError): ApiError {
  const timestamp = new Date().toISOString();
  const path = error.config?.url || 'unknown';
  
  // Handle network errors (no response)
  if (!error.response) {
    let message = NETWORK_ERROR_MESSAGES.NETWORK_ERROR;
    let errorCode = 'NETWORK_ERROR';

    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      message = NETWORK_ERROR_MESSAGES.TIMEOUT;
      errorCode = 'TIMEOUT';
    } else if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error')) {
      message = NETWORK_ERROR_MESSAGES.NETWORK_ERROR;
      errorCode = 'NETWORK_ERROR';
    } else if (error.code === 'ERR_CONNECTION_REFUSED') {
      message = NETWORK_ERROR_MESSAGES.CONNECTION_REFUSED;
      errorCode = 'CONNECTION_REFUSED';
    } else if (error.code === 'ERR_INTERNET_DISCONNECTED') {
      message = NETWORK_ERROR_MESSAGES.NO_INTERNET;
      errorCode = 'NO_INTERNET';
    } else if (error.code === 'ERR_NAME_NOT_RESOLVED') {
      message = NETWORK_ERROR_MESSAGES.DNS_FAILURE;
      errorCode = 'DNS_FAILURE';
    }

    return {
      data: null,
      status: 0,
      message,
      error: errorCode,
      code: error.code,
      timestamp,
      path,
    };
  }

  // Handle HTTP response errors
  const response = error.response;
  const status = response.status;
  const responseData = response.data as any; // Type assertion for flexible response data

  // Extract message from response data or use default
  let message = getUserFriendlyMessage(error);
  
  // Try to get more specific message from response
  if (responseData) {
    if (typeof responseData === 'string') {
      message = responseData;
    } else if (responseData.message) {
      message = responseData.message;
    } else if (responseData.error) {
      message = responseData.error;
    } else if (responseData.details) {
      message = responseData.details;
    }
  }

  // Handle specific error types
  const category = getErrorCategory(status);
  let errorCode = `HTTP_${status}`;

  // Add more specific error codes based on common patterns
  if (responseData?.code) {
    errorCode = responseData.code;
  } else if (responseData?.error_code) {
    errorCode = responseData.error_code;
  } else if (responseData?.errorCode) {
    errorCode = responseData.errorCode;
  }

  return {
    data: responseData,
    status,
    message,
    error: errorCode,
    code: error.code,
    timestamp,
    path,
  };
}

// Create structured error object that matches ApiResponse format
export function createStructuredError(error: AxiosError): ApiError {
  const structuredError = handleApiError(error);
  
  // Log error in development
  if (process.env.NODE_ENV === 'development') {
    console.group('🚨 API Error Details');
    console.error('Status:', structuredError.status);
    console.error('Message:', structuredError.message);
    console.error('Error Code:', structuredError.error);
    console.error('Timestamp:', structuredError.timestamp);
    console.error('Path:', structuredError.path);
    if (structuredError.data) {
      console.error('Response Data:', structuredError.data);
    }
    console.groupEnd();
  }

  return structuredError;
}

// Check if error is retryable
export function isRetryableError(error: ApiError): boolean {
  // Network errors are usually retryable
  if (error.status === 0) {
    return true;
  }

  // 5xx server errors are retryable
  if (error.status >= 500) {
    return true;
  }

  // Some 4xx errors are retryable
  if (error.status === 408 || error.status === 429) {
    return true;
  }

  return false;
}

// Get retry delay based on error type
export function getRetryDelay(error: ApiError, attempt: number): number {
  const baseDelay = 1000; // 1 second
  const maxDelay = 30000; // 30 seconds
  
  // Exponential backoff with jitter
  const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
  const jitter = Math.random() * 0.1 * delay; // 10% jitter
  
  return Math.floor(delay + jitter);
}
