import { ApiResponse, ApiError, RequestState, ApiRequest } from '../types/api';
import { ApiClient } from './client';

// Default API client instance
const defaultClient = new ApiClient();

// Request state management
interface RequestStateManager<T> {
  state: RequestState;
  data: T | null;
  error: ApiError | null;
}

// Create a request function with state management
export function createRequestWithState<T = any>() {
  let stateManager: RequestStateManager<T> = {
    state: 'idle',
    data: null,
    error: null,
  };

  const request = async (
    requestFn: () => Promise<ApiResponse<T>>,
    onStateChange?: (state: RequestStateManager<T>) => void
  ): Promise<T> => {
    // Set loading state
    stateManager = { ...stateManager, state: 'loading', error: null };
    onStateChange?.(stateManager);

    try {
      const response = await requestFn();
      
      // Set success state
      stateManager = {
        ...stateManager,
        state: 'success',
        data: response.data,
        error: null,
      };
      onStateChange?.(stateManager);

      return response.data;
    } catch (error) {
      // Set error state
      stateManager = {
        ...stateManager,
        state: 'error',
        error: error as ApiError,
      };
      onStateChange?.(stateManager);

      throw error;
    }
  };

  const getState = () => stateManager;
  const reset = (callback?: (state: RequestStateManager<T>) => void) => {
    stateManager = { state: 'idle', data: null, error: null };
    callback?.(stateManager);
  };

  return { request, getState, reset };
}

// Generic request function that apps can reuse
export async function apiRequest<T = any>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  config?: Partial<ApiRequest>,
  client: ApiClient = defaultClient
): Promise<T> {
  const requestFn = () => {
    switch (method) {
      case 'GET':
        return client.get<T>(url, config);
      case 'POST':
        return client.post<T>(url, config?.data, config);
      case 'PUT':
        return client.put<T>(url, config?.data, config);
      case 'PATCH':
        return client.patch<T>(url, config?.data, config);
      case 'DELETE':
        return client.delete<T>(url, config);
      default:
        throw new Error(`Unsupported HTTP method: ${method}`);
    }
  };

  const response = await requestFn();
  return response.data;
}

// Convenience functions for each HTTP method
export const api = {
  get: <T = any>(url: string, config?: Partial<ApiRequest>, client?: ApiClient) =>
    apiRequest<T>('GET', url, config, client),
  
  post: <T = any>(url: string, data?: any, config?: Partial<ApiRequest>, client?: ApiClient) =>
    apiRequest<T>('POST', url, { ...config, data }, client),
  
  put: <T = any>(url: string, data?: any, config?: Partial<ApiRequest>, client?: ApiClient) =>
    apiRequest<T>('PUT', url, { ...config, data }, client),
  
  patch: <T = any>(url: string, data?: any, config?: Partial<ApiRequest>, client?: ApiClient) =>
    apiRequest<T>('PATCH', url, { ...config, data }, client),
  
  delete: <T = any>(url: string, config?: Partial<ApiRequest>, client?: ApiClient) =>
    apiRequest<T>('DELETE', url, config, client),
};

// Hook-like function for React components (if using React)
export function useApiRequest<T = any>() {
  const { request, getState, reset } = createRequestWithState<T>();
  
  return {
    request,
    state: getState().state,
    data: getState().data,
    error: getState().error,
    loading: getState().state === 'loading',
    success: getState().state === 'success',
    reset,
  };
}

// Export default client for apps to use directly
export { defaultClient as apiClient };
export * from '../types/api';
