import { useState, useCallback, useEffect } from 'react';
import { ApiError } from '../types/api';
import { ErrorCategory } from '../utils/errorMessages';

interface ErrorHandlerState {
  errors: ApiError[];
  lastError: ApiError | null;
  errorCount: number;
}

interface ErrorHandlerOptions {
  maxErrors?: number;
  autoClear?: boolean;
  clearDelay?: number;
  onError?: (error: ApiError) => void;
  onErrorClear?: (error: ApiError) => void;
}

interface ErrorHandlerReturn {
  errors: ApiError[];
  lastError: ApiError | null;
  errorCount: number;
  addError: (error: ApiError) => void;
  clearError: (index: number) => void;
  clearAllErrors: () => void;
  clearLastError: () => void;
  hasError: (category?: ErrorCategory) => boolean;
  getErrorsByCategory: (category: ErrorCategory) => ApiError[];
  getErrorsByStatus: (status: number) => ApiError[];
}

export function useErrorHandler(options: ErrorHandlerOptions = {}): ErrorHandlerReturn {
  const {
    maxErrors = 10,
    autoClear = false,
    clearDelay = 5000,
    onError,
    onErrorClear,
  } = options;

  const [state, setState] = useState<ErrorHandlerState>({
    errors: [],
    lastError: null,
    errorCount: 0,
  });

  const addError = useCallback((error: ApiError) => {
    setState(prevState => {
      const newErrors = [...prevState.errors, error].slice(-maxErrors);
      const newErrorCount = prevState.errorCount + 1;
      
      // Call error callback
      onError?.(error);
      
      return {
        errors: newErrors,
        lastError: error,
        errorCount: newErrorCount,
      };
    });
  }, [maxErrors, onError]);

  const clearError = useCallback((index: number) => {
    setState(prevState => {
      if (index < 0 || index >= prevState.errors.length) {
        return prevState;
      }
      
      const errorToRemove = prevState.errors[index];
      const newErrors = prevState.errors.filter((_, i) => i !== index);
      
      // Call clear callback
      onErrorClear?.(errorToRemove);
      
      return {
        ...prevState,
        errors: newErrors,
        lastError: newErrors.length > 0 ? newErrors[newErrors.length - 1] : null,
      };
    });
  }, [onErrorClear]);

  const clearAllErrors = useCallback(() => {
    setState(prevState => {
      // Call clear callback for all errors
      prevState.errors.forEach(error => onErrorClear?.(error));
      
      return {
        errors: [],
        lastError: null,
        errorCount: prevState.errorCount, // Keep count for statistics
      };
    });
  }, [onErrorClear]);

  const clearLastError = useCallback(() => {
    setState(prevState => {
      if (prevState.errors.length === 0) {
        return prevState;
      }
      
      const lastError = prevState.errors[prevState.errors.length - 1];
      const newErrors = prevState.errors.slice(0, -1);
      
      // Call clear callback
      onErrorClear?.(lastError);
      
      return {
        ...prevState,
        errors: newErrors,
        lastError: newErrors.length > 0 ? newErrors[newErrors.length - 1] : null,
      };
    });
  }, [onErrorClear]);

  const hasError = useCallback((category?: ErrorCategory): boolean => {
    if (!category) {
      return state.errors.length > 0;
    }
    
    return state.errors.some(error => {
      // This would need to be implemented based on how you determine error categories
      // For now, we'll check status codes
      return getErrorCategoryFromStatus(error.status) === category;
    });
  }, [state.errors]);

  const getErrorsByCategory = useCallback((category: ErrorCategory): ApiError[] => {
    return state.errors.filter(error => {
      return getErrorCategoryFromStatus(error.status) === category;
    });
  }, [state.errors]);

  const getErrorsByStatus = useCallback((status: number): ApiError[] => {
    return state.errors.filter(error => error.status === status);
  }, [state.errors]);

  // Auto-clear functionality
  useEffect(() => {
    if (autoClear && state.errors.length > 0) {
      const timer = setTimeout(() => {
        clearLastError();
      }, clearDelay);

      return () => clearTimeout(timer);
    }
  }, [autoClear, clearDelay, state.errors.length, clearLastError]);

  return {
    errors: state.errors,
    lastError: state.lastError,
    errorCount: state.errorCount,
    addError,
    clearError,
    clearAllErrors,
    clearLastError,
    hasError,
    getErrorsByCategory,
    getErrorsByStatus,
  };
}

// Helper function to determine error category from status code
function getErrorCategoryFromStatus(status: number): ErrorCategory {
  if (status >= 400 && status < 500) {
    if (status === 401) return ErrorCategory.AUTHENTICATION_ERROR;
    if (status === 403) return ErrorCategory.AUTHORIZATION_ERROR;
    if (status === 404) return ErrorCategory.NOT_FOUND_ERROR;
    if (status === 422) return ErrorCategory.VALIDATION_ERROR;
    if (status === 429) return ErrorCategory.RATE_LIMIT_ERROR;
    return ErrorCategory.CLIENT_ERROR;
  }
  
  if (status >= 500) {
    return ErrorCategory.SERVER_ERROR;
  }
  
  if (status === 0) {
    return ErrorCategory.NETWORK_ERROR;
  }
  
  return ErrorCategory.UNKNOWN_ERROR;
}

// Hook for handling specific error types
export function useErrorBoundary() {
  const [hasError, setHasError] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const resetError = useCallback(() => {
    setHasError(false);
    setError(null);
  }, []);

  const captureError = useCallback((error: Error) => {
    setError(error);
    setHasError(true);
  }, []);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      captureError(new Error(event.message));
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      captureError(new Error(event.reason));
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [captureError]);

  return {
    hasError,
    error,
    resetError,
    captureError,
  };
}