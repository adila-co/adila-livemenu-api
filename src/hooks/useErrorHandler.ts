import { useEffect, useCallback } from 'react';
import { ApiError } from '../types/api';
import { ErrorCategory } from '../utils/errorMessages';

interface UseErrorHandlerOptions {
  onError?: (error: ApiError) => void;
  onAuthError?: (error: ApiError) => void;
  onNetworkError?: (error: ApiError) => void;
  onServerError?: (error: ApiError) => void;
  onClientError?: (error: ApiError) => void;
}

export function useErrorHandler(options: UseErrorHandlerOptions = {}) {
  const {
    onError,
    onAuthError,
    onNetworkError,
    onServerError,
    onClientError,
  } = options;

  const handleError = useCallback((error: ApiError) => {
    // Call general error handler
    onError?.(error);

    // Call specific error handlers based on error category
    switch (error.status) {
      case 401:
      case 403:
        onAuthError?.(error);
        break;
      case 0: // Network error
        onNetworkError?.(error);
        break;
      default:
        if (error.status >= 500) {
          onServerError?.(error);
        } else if (error.status >= 400) {
          onClientError?.(error);
        }
        break;
    }
  }, [onError, onAuthError, onNetworkError, onServerError, onClientError]);

  // Set up global error event listeners
  useEffect(() => {
    const handleAuthLogout = (event: CustomEvent) => {
      console.log('Auth logout event:', event.detail);
      // Handle auth logout globally
    };

    const handleAccessDenied = (event: CustomEvent) => {
      console.log('Access denied event:', event.detail);
      // Handle access denied globally
    };

    const handleRateLimited = (event: CustomEvent) => {
      console.log('Rate limited event:', event.detail);
      // Handle rate limiting globally
    };

    window.addEventListener('auth:logout', handleAuthLogout as EventListener);
    window.addEventListener('auth:access-denied', handleAccessDenied as EventListener);
    window.addEventListener('api:rate-limited', handleRateLimited as EventListener);

    return () => {
      window.removeEventListener('auth:logout', handleAuthLogout as EventListener);
      window.removeEventListener('auth:access-denied', handleAccessDenied as EventListener);
      window.removeEventListener('api:rate-limited', handleRateLimited as EventListener);
    };
  }, []);

  return { handleError };
}

// Hook for handling specific error types
export function useErrorCategory() {
  const getCategoryFromStatus = useCallback((status: number): ErrorCategory => {
    if (status === 0) return ErrorCategory.NETWORK_ERROR;
    if (status === 401) return ErrorCategory.AUTHENTICATION_ERROR;
    if (status === 403) return ErrorCategory.AUTHORIZATION_ERROR;
    if (status === 404) return ErrorCategory.NOT_FOUND_ERROR;
    if (status === 422) return ErrorCategory.VALIDATION_ERROR;
    if (status === 429) return ErrorCategory.RATE_LIMIT_ERROR;
    if (status >= 500) return ErrorCategory.SERVER_ERROR;
    if (status >= 400) return ErrorCategory.CLIENT_ERROR;
    return ErrorCategory.UNKNOWN_ERROR;
  }, []);

  const isRetryable = useCallback((status: number): boolean => {
    const category = getCategoryFromStatus(status);
    return [
      ErrorCategory.NETWORK_ERROR,
      ErrorCategory.SERVER_ERROR,
      ErrorCategory.TIMEOUT_ERROR,
      ErrorCategory.RATE_LIMIT_ERROR,
    ].includes(category);
  }, [getCategoryFromStatus]);

  const isAuthError = useCallback((status: number): boolean => {
    return status === 401 || status === 403;
  }, []);

  const isClientError = useCallback((status: number): boolean => {
    return status >= 400 && status < 500;
  }, []);

  const isServerError = useCallback((status: number): boolean => {
    return status >= 500;
  }, []);

  return {
    getCategoryFromStatus,
    isRetryable,
    isAuthError,
    isClientError,
    isServerError,
  };
}
