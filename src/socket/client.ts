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

  public async connect(url?: string, options?: SocketConfig['options']): Promise<void> {
    // Disconnect existing connection if any
    if (this.socket?.connected) {
      this.disconnect();
    }

    const connectUrl = url || this.defaultUrl;
    const connectOptions = { ...this.defaultOptions, ...options };

    this.state.connecting = true;
    this.state.error = null;

    try {
      this.socket = io(connectUrl, connectOptions);

      // Set up connection event handlers
      this.setupEventHandlers();

      // Wait for connection or timeout
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Connection timeout'));
        }, connectOptions.timeout || 20000);

        this.socket!.on('connect', () => {
          clearTimeout(timeout);
          resolve();
        });

        this.socket!.on('connect_error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });
      });

      this.state.connected = true;
      this.state.connecting = false;
      this.state.reconnectAttempts = 0;

    } catch (error) {
      this.state.connecting = false;
      this.state.error = error as Error;
      throw error;
    }
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.state.connected = false;
    this.state.connecting = false;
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
      this.state.connected = true;
      this.state.connecting = false;
      this.state.error = null;
      this.state.reconnectAttempts = 0;
      
      if (process.env.NODE_ENV === 'development') {
        console.log('🔌 Socket connected:', this.socket?.id);
      }
    });

    this.socket.on('disconnect', (reason) => {
      this.state.connected = false;
      this.state.connecting = false;
      
      if (process.env.NODE_ENV === 'development') {
        console.log('🔌 Socket disconnected:', reason);
      }
    });

    this.socket.on('connect_error', (error) => {
      this.state.connecting = false;
      this.state.error = error;
      
      if (process.env.NODE_ENV === 'development') {
        console.error('❌ Socket connection error:', error);
      }
    });

    this.socket.on('reconnect', (attemptNumber) => {
      this.state.reconnectAttempts = attemptNumber;
      this.state.connected = true;
      this.state.error = null;
      
      if (process.env.NODE_ENV === 'development') {
        console.log('🔄 Socket reconnected after', attemptNumber, 'attempts');
      }
    });

    this.socket.on('reconnect_error', (error) => {
      this.state.error = error;
      
      if (process.env.NODE_ENV === 'development') {
        console.error('❌ Socket reconnection error:', error);
      }
    });

    this.socket.on('reconnect_failed', () => {
      this.state.error = new Error('Reconnection failed');
      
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
