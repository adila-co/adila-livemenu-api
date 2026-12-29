import { useEffect, useState, useCallback, useRef } from 'react';
import { SocketClient, getSocketClient } from '../socket/client';
import { SocketEventMap, SocketState } from '../types/socket';

interface UseSocketOptions {
  autoConnect?: boolean;
  url?: string;
  options?: {
    autoConnect?: boolean;
    transports?: string[];
    timeout?: number;
    auth?: Record<string, any>;
    query?: Record<string, string>;
  };
}

interface UseSocketReturn {
  socket: SocketClient;
  state: SocketState;
  connect: (url?: string, options?: UseSocketOptions['options']) => Promise<void>;
  disconnect: () => void;
  on: <K extends keyof SocketEventMap>(event: K, listener: SocketEventMap[K]) => void;
  off: <K extends keyof SocketEventMap>(event: K, listener?: SocketEventMap[K]) => void;
  emit: <K extends keyof SocketEventMap>(event: K, ...args: Parameters<SocketEventMap[K]>) => void;
  isConnected: boolean;
  socketId: string | undefined;
}

export function useSocket(options: UseSocketOptions = {}): UseSocketReturn {
  const { autoConnect = false, url, options: socketOptions } = options;
  
  // Get the singleton socket client
  const socket = getSocketClient(url, socketOptions);
  
  const [state, setState] = useState<SocketState>(socket.getState());

  // Stay in sync with the shared socket, whichever component changes it
  useEffect(() => {
    const syncState = () => setState(socket.getState());
    syncState();
    return socket.subscribe(syncState);
  }, [socket]);

  // The shared client already exists by the time this hook runs, so the hook's
  // own url and options have to be passed on each connect
  const defaultsRef = useRef({ url, options: socketOptions });
  defaultsRef.current = { url, options: socketOptions };

  // Connect function
  const connect = useCallback((connectUrl?: string, connectOptions?: UseSocketOptions['options']) => {
    const defaults = defaultsRef.current;
    return socket.connect(connectUrl ?? defaults.url, { ...defaults.options, ...connectOptions });
  }, [socket]);

  // Disconnect function
  const disconnect = useCallback(() => {
    socket.disconnect();
  }, [socket]);

  // Event listener functions
  const on = useCallback(<K extends keyof SocketEventMap>(event: K, listener: SocketEventMap[K]) => {
    socket.on(event, listener);
  }, [socket]);

  const off = useCallback(<K extends keyof SocketEventMap>(event: K, listener?: SocketEventMap[K]) => {
    socket.off(event, listener);
  }, [socket]);

  const emit = useCallback(<K extends keyof SocketEventMap>(event: K, ...args: Parameters<SocketEventMap[K]>) => {
    socket.emit(event, ...args);
  }, [socket]);

  // Auto-connect effect
  useEffect(() => {
    if (autoConnect && !socket.isConnected()) {
      // Failures are reported through state.error
      connect().catch(() => {});
    }
  }, [autoConnect, connect, socket]);

  // Cleanup effect
  useEffect(() => {
    return () => {
      // Note: We don't disconnect here since it's a singleton
      // The socket connection is shared across all components
    };
  }, []);

  return {
    socket,
    state,
    connect,
    disconnect,
    on,
    off,
    emit,
    isConnected: state.connected,
    socketId: socket.getId(),
  };
}

// Hook for specific socket events
export function useSocketEvent<T = any>(
  event: string,
  callback: (data: T) => void,
  dependencies: any[] = []
) {
  const { socket, isConnected } = useSocket();

  useEffect(() => {
    if (!isConnected) return;

    socket.on(event as keyof SocketEventMap, callback as any);

    return () => {
      socket.off(event as keyof SocketEventMap, callback as any);
    };
  }, [isConnected, event, socket, ...dependencies]);
}
