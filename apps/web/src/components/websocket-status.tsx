'use client';

import { useWebSocket } from '@/hooks/use-websocket';
import { Wifi, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export function WebSocketStatus({ className }: { className?: string }) {
  const { isConnected, reconnectAttempts } = useWebSocket();

  // Only show in development or if there are connection issues
  if (process.env.NODE_ENV !== 'development' && isConnected && reconnectAttempts === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex items-center gap-2 px-2 py-1 rounded-md text-xs',
        isConnected
          ? 'bg-green-500/10 text-green-500 border border-green-500/20'
          : 'bg-red-500/10 text-red-500 border border-red-500/20',
        className
      )}
      title={isConnected ? 'WebSocket Connected' : `WebSocket Disconnected${reconnectAttempts > 0 ? ` (Reconnecting... ${reconnectAttempts})` : ''}`}
    >
      {isConnected ? (
        <>
          <Wifi className="w-3 h-3" />
          <span>Live</span>
        </>
      ) : (
        <>
          <WifiOff className="w-3 h-3" />
          <span>Offline</span>
        </>
      )}
    </div>
  );
}

