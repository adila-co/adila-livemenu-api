// Socket.io types and interfaces

export interface SocketEventMap {
  // Default socket events
  connect: () => void;
  disconnect: (reason: string) => void;
  connect_error: (error: Error) => void;
  reconnect: (attemptNumber: number) => void;
  reconnect_error: (error: Error) => void;
  reconnect_failed: () => void;
  ping: () => void;
  pong: (latency: number) => void;
  
  // Custom events - extend this interface in your app
  [key: string]: (...args: any[]) => void;
}

export interface SocketConfig {
  url?: string;
  options?: {
    autoConnect?: boolean;
    transports?: string[];
    timeout?: number;
    auth?: Record<string, any>;
    query?: Record<string, string>;
  };
}

export interface SocketClientInterface {
  connect(url?: string, options?: SocketConfig['options']): Promise<void>;
  disconnect(): void;
  on<K extends keyof SocketEventMap>(event: K, listener: SocketEventMap[K]): void;
  off<K extends keyof SocketEventMap>(event: K, listener?: SocketEventMap[K]): void;
  emit<K extends keyof SocketEventMap>(event: K, ...args: Parameters<SocketEventMap[K]>): void;
  isConnected(): boolean;
  getId(): string | undefined;
  getState(): SocketState;
}

export type SocketEventListener<T = any> = (data: T) => void;

export interface SocketState {
  connected: boolean;
  connecting: boolean;
  error: Error | null;
  reconnectAttempts: number;
}
