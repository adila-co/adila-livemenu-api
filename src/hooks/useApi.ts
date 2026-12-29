import { useState, useEffect, useCallback, useRef } from 'react';
import { ApiRequest, ApiResponse, ApiError } from '../types/api';
import { apiClient } from '../api/request';

interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: ApiError | null;
}

interface UseApiOptions {
  immediate?: boolean; // Whether to execute the request immediately
  dependencies?: any[]; // Dependencies for automatic refetch
}

interface UseApiReturn<T> extends UseApiState<T> {
  refetch: () => Promise<void>;
}

export function useApi<T = any>(
  request: { method?: string; url: string; data?: any; params?: Record<string, any>; headers?: Record<string, string>; timeout?: number },
  options: UseApiOptions = {}
): UseApiReturn<T> {
  const { immediate = true, dependencies = [] } = options;
  
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
  });

  const requestRef = useRef(request);
  const isMountedRef = useRef(true);

  // Update request ref when request changes
  requestRef.current = request;

  // Cleanup function
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const executeRequest = useCallback(async () => {
    if (!isMountedRef.current) return;

    setState((prev: UseApiState<T>) => ({ ...prev, loading: true, error: null }));

    try {
      // Extract method and URL from the request
      const { method = 'GET', url, ...requestConfig } = requestRef.current as any;
      
      if (!url) {
        throw new Error('URL is required in the request');
      }

      let response: ApiResponse<T>;

      switch (method.toUpperCase()) {
        case 'GET':
          response = await apiClient.get<T>(url, requestConfig);
          break;
        case 'POST':
          response = await apiClient.post<T>(url, requestConfig.data, requestConfig);
          break;
        case 'PUT':
          response = await apiClient.put<T>(url, requestConfig.data, requestConfig);
          break;
        case 'PATCH':
          response = await apiClient.patch<T>(url, requestConfig.data, requestConfig);
          break;
        case 'DELETE':
          response = await apiClient.delete<T>(url, requestConfig);
          break;
        default:
          throw new Error(`Unsupported HTTP method: ${method}`);
      }

      if (isMountedRef.current) {
        setState({
          data: response.data,
          loading: false,
          error: null,
        });
      }
    } catch (error) {
      if (isMountedRef.current) {
        setState({
          data: null,
          loading: false,
          error: error as ApiError,
        });
      }
    }
  }, []);

  const refetch = useCallback(async () => {
    await executeRequest();
  }, [executeRequest]);

  // Execute request immediately or when dependencies change
  useEffect(() => {
    if (immediate) {
      executeRequest();
    }
  }, [immediate, executeRequest, ...dependencies]);

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    refetch,
  };
}

// Convenience hooks for different HTTP methods
export function useApiGet<T = any>(
  url: string,
  params?: Record<string, any>,
  options?: UseApiOptions
): UseApiReturn<T> {
  return useApi<T>(
    {
      method: 'GET',
      url,
      params,
    },
    options
  );
}

export function useApiPost<T = any>(
  url: string,
  data?: any,
  options?: UseApiOptions
): UseApiReturn<T> {
  return useApi<T>(
    {
      method: 'POST',
      url,
      data,
    },
    options
  );
}

export function useApiPut<T = any>(
  url: string,
  data?: any,
  options?: UseApiOptions
): UseApiReturn<T> {
  return useApi<T>(
    {
      method: 'PUT',
      url,
      data,
    },
    options
  );
}

export function useApiPatch<T = any>(
  url: string,
  data?: any,
  options?: UseApiOptions
): UseApiReturn<T> {
  return useApi<T>(
    {
      method: 'PATCH',
      url,
      data,
    },
    options
  );
}

export function useApiDelete<T = any>(
  url: string,
  options?: UseApiOptions
): UseApiReturn<T> {
  return useApi<T>(
    {
      method: 'DELETE',
      url,
    },
    options
  );
}
