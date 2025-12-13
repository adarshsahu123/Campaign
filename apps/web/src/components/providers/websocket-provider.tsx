'use client';

import { useWebSocket } from '@/hooks/use-websocket';
import { useEffect } from 'react';

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { isConnected } = useWebSocket();

  // Optional: Show connection status in dev mode
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log('WebSocket connection status:', isConnected ? 'Connected' : 'Disconnected');
    }
  }, [isConnected]);

  return <>{children}</>;
}

