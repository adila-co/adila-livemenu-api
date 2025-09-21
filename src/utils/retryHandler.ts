import { AxiosRequestConfig, AxiosResponse } from 'axios';
import { ApiError } from '../types/api';
import { isRetryableError, getRetryDelay } from './errorHandler';

export interface RetryConfig {
  retries?: number;
  retryDelay?: number;
  retryCondition?: (error: ApiError) => boolean;
  retryDelayFactor?: number;
  maxRetryDelay?: number;
}

export interface RetryState {
  attempt: number;
  maxAttempts: number;
  lastError?: ApiError;
}

export class RetryHandler {
  private config: Required<RetryConfig>;

  constructor(config: RetryConfig = {}) {
    this.config = {
      retries: config.retries ?? 3,
      retryDelay: config.retryDelay ?? 1000,
      retryCondition: config.retryCondition ?? isRetryableError,
      retryDelayFactor: config.retryDelayFactor ?? 2,
      maxRetryDelay: config.maxRetryDelay ?? 30000,
    };
  }

  async executeWithRetry<T>(
    requestFn: () => Promise<AxiosResponse<T>>,
    retryState: RetryState = { attempt: 0, maxAttempts: this.config.retries }
  ): Promise<AxiosResponse<T>> {
    try {
      const response = await requestFn();
      
      // Reset retry state on success
      retryState.attempt = 0;
      retryState.lastError = undefined;
      
      return response;
    } catch (error: any) {
      retryState.lastError = error as ApiError;
      
      // Check if we should retry
      if (this.shouldRetry(retryState)) {
        return this.retry(requestFn, retryState);
      }
      
      // No more retries, throw the error
      throw error;
    }
  }

  private shouldRetry(retryState: RetryState): boolean {
    // Check if we've exceeded max attempts
    if (retryState.attempt >= retryState.maxAttempts) {
      return false;
    }

    // Check if the error is retryable
    if (retryState.lastError && !this.config.retryCondition(retryState.lastError)) {
      return false;
    }

    return true;
  }

  private async retry<T>(
    requestFn: () => Promise<AxiosResponse<T>>,
    retryState: RetryState
  ): Promise<AxiosResponse<T>> {
    retryState.attempt++;
    
    // Calculate delay with exponential backoff
    const delay = this.calculateDelay(retryState.attempt);
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔄 Retrying request (attempt ${retryState.attempt}/${retryState.maxAttempts}) after ${delay}ms`);
    }

    // Wait before retrying
    await this.sleep(delay);
    
    // Retry the request
    return this.executeWithRetry(requestFn, retryState);
  }

  private calculateDelay(attempt: number): number {
    // Use the error handler's retry delay if available
    if (this.config.retryCondition && this.config.retryCondition({} as ApiError)) {
      return getRetryDelay({} as ApiError, attempt - 1);
    }

    // Exponential backoff with jitter
    const baseDelay = this.config.retryDelay;
    const delay = Math.min(
      baseDelay * Math.pow(this.config.retryDelayFactor, attempt - 1),
      this.config.maxRetryDelay
    );
    
    // Add jitter (10% random variation)
    const jitter = Math.random() * 0.1 * delay;
    
    return Math.floor(delay + jitter);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Default retry handler instance
export const defaultRetryHandler = new RetryHandler();

// Utility function to wrap axios requests with retry logic
export async function withRetry<T>(
  requestFn: () => Promise<AxiosResponse<T>>,
  retryConfig?: RetryConfig
): Promise<AxiosResponse<T>> {
  const handler = retryConfig ? new RetryHandler(retryConfig) : defaultRetryHandler;
  return handler.executeWithRetry(requestFn);
}
