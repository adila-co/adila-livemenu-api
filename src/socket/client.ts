import { io, Socket } from 'socket.io-client';
import { 
  SocketEventMap, 
  SocketConfig, 
  SocketClientInterface, 
  SocketState 
} from '../types/socket';

export class SocketClient implements SocketClientInterface {
  private static instance: SocketClient | null = null;
  private socket: Socket | null = null;
  private state: SocketState = {
    connected: false,
    connecting: false,
    error: null,
    reconnectAttempts: 0,
  };
  private stateListeners = new Set<() => void>();
  private pending: { url: string; promise: Promise<void> } | null = null;
  private cancelPending: (() => void) | null = null;
  private defaultUrl: string;
  private defaultOptions: SocketConfig['options'];

  private constructor(url?: string, options?: SocketConfig['options']) {
    this.defaultUrl = url || process.env.REACT_APP_SOCKET_URL || 'http://localhost:3000';
    this.defaultOptions = {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      timeout: 20000,
      ...options,
    };
  }

  // Singleton pattern implementation
  public static getInstance(url?: string, options?: SocketConfig['options']): SocketClient {
    if (!SocketClient.instance) {
      SocketClient.instance = new SocketClient(url, options);
    }
    return SocketClient.instance;
  }

  // Reset singleton (useful for testing)
  public static resetInstance(): void {
    if (SocketClient.instance?.socket) {
      SocketClient.instance.socket.disconnect();
    }
    SocketClient.instance = null;
  }

  public connect(url?: string, options?: SocketConfig['options']): Promise<void> {
    const connectUrl = url || this.defaultUrl;

    // Share an attempt already in progress instead of opening a second socket
    if (this.pending?.url === connectUrl) {
      return this.pending.promise;
    }

    // Drop any previous socket, including one still retrying in the background
    this.disconnect();

    const connectOptions = { ...this.defaultOptions, ...options };
    const socket = io(connectUrl, connectOptions);
    this.socket = socket;
    this.setupEventHandlers();
    this.updateState({ connecting: true, error: null });

    const promise = new Promise<void>((resolve, reject) => {
      const settle = (error?: Error) => {
        clearTimeout(timer);
        // Ignore the outcome if a newer attempt has replaced this one
        if (this.socket === socket) {
          this.pending = null;
          if (error) {
            this.updateState({ connecting: false, error });
          }
        }
        error ? reject(error) : resolve();
      };
      const timer = setTimeout(
        () => settle(new Error('Connection timeout')),
        connectOptions.timeout || 20000
      );

      socket.once('connect', () => settle());
      socket.once('connect_error', settle);
      this.cancelPending = () => settle(new Error('Connection cancelled'));
    });
    this.pending = { url: connectUrl, promise };

    // autoConnect is off by default, so the socket has to be opened explicitly.
    // This does nothing if it is already opening.
    socket.connect();

    return promise;
  }

  public disconnect(): void {
    const socket = this.socket;
    const cancel = this.pending ? this.cancelPending : null;

    this.socket = null;
    this.pending = null;
    this.cancelPending = null;

    socket?.disconnect();
    cancel?.();
    this.updateState({ connected: false, connecting: false });
  }

  // Get notified whenever the connection state changes. Returns an unsubscribe function.
  public subscribe(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private updateState(changes: Partial<SocketState>): void {
    this.state = { ...this.state, ...changes };
    this.stateListeners.forEach((listener) => listener());
  }

  public on<K extends keyof SocketEventMap>(event: K, listener: SocketEventMap[K]): void {
    if (!this.socket) {
      console.warn('Socket not connected. Call connect() first.');
      return;
    }
    this.socket.on(event as string, listener as any);
  }

  public off<K extends keyof SocketEventMap>(event: K, listener?: SocketEventMap[K]): void {
    if (!this.socket) {
      return;
    }
    if (listener) {
      this.socket.off(event as string, listener as any);
    } else {
      this.socket.removeAllListeners(event as string);
    }
  }

  public emit<K extends keyof SocketEventMap>(event: K, ...args: Parameters<SocketEventMap[K]>): void {
    if (!this.socket || !this.state.connected) {
      console.warn('Socket not connected. Cannot emit event:', event);
      return;
    }
    this.socket.emit(event as string, ...args);
  }

  public isConnected(): boolean {
    return this.state.connected && this.socket?.connected === true;
  }

  public getId(): string | undefined {
    return this.socket?.id;
  }

  public getState(): SocketState {
    return { ...this.state };
  }

  // Utility methods
  public reconnect(): void {
    if (this.socket) {
      this.socket.connect();
    }
  }

  public addAuthToken(token: string): void {
    if (this.socket) {
      this.socket.auth = { ...this.socket.auth, token };
    }
  }

  public removeAuthToken(): void {
    if (this.socket) {
      this.socket.auth = { ...this.socket.auth, token: undefined };
    }
  }

  private setupEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      this.updateState({ connected: true, connecting: false, error: null, reconnectAttempts: 0 });
      
      if (process.env.NODE_ENV === 'development') {
        console.log('🔌 Socket connected:', this.socket?.id);
      }
    });

    this.socket.on('disconnect', (reason) => {
      this.updateState({ connected: false, connecting: false });
      
      if (process.env.NODE_ENV === 'development') {
        console.log('🔌 Socket disconnected:', reason);
      }
    });

    this.socket.on('connect_error', (error) => {
      this.updateState({ connecting: false, error });
      
      if (process.env.NODE_ENV === 'development') {
        console.error('❌ Socket connection error:', error);
      }
    });

    this.socket.on('reconnect', (attemptNumber) => {
      this.updateState({ reconnectAttempts: attemptNumber, connected: true, error: null });
      
      if (process.env.NODE_ENV === 'development') {
        console.log('🔄 Socket reconnected after', attemptNumber, 'attempts');
      }
    });

    this.socket.on('reconnect_error', (error) => {
      this.updateState({ error });
      
      if (process.env.NODE_ENV === 'development') {
        console.error('❌ Socket reconnection error:', error);
      }
    });

    this.socket.on('reconnect_failed', () => {
      this.updateState({ error: new Error('Reconnection failed') });
      
      if (process.env.NODE_ENV === 'development') {
        console.error('❌ Socket reconnection failed');
      }
    });
  }
}

// Export singleton instance getter
export const getSocketClient = (url?: string, options?: SocketConfig['options']): SocketClient => {
  return SocketClient.getInstance(url, options);
};

// Export the singleton instance for direct use
export const socketClient = SocketClient.getInstance();
