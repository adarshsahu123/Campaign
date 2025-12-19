'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/auth-store';
import { useQueryClient } from '@tanstack/react-query';

interface WebSocketEvent {
  type: string;
  data: any;
}

export function useWebSocket() {
  const { accessToken, workspace, user } = useAuthStore();
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);

  const connect = useCallback(() => {
    if (!accessToken || !workspace?.id) {
      console.warn('WebSocket: Cannot connect - missing token or workspace', {
        hasToken: !!accessToken,
        hasWorkspace: !!workspace?.id,
      });
      return;
    }
    
    if (socketRef.current?.connected) {
      console.log('WebSocket: Already connected');
      return;
    }

    // Disconnect existing connection if any
    if (socketRef.current) {
      socketRef.current.disconnect();
    }

    // Extract base URL from NEXT_PUBLIC_API_URL (remove /api if present)
    // Socket.IO connects to the base server, not the /api path
    // Use typeof window check for Next.js client-side only
    const apiUrl = (typeof window !== 'undefined' 
      ? (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000')
      : 'http://localhost:4000');
    const apiBaseUrl = apiUrl.replace('/api', '').replace(/\/$/, '');
    console.log('WebSocket: Attempting to connect to', apiBaseUrl, 'with workspace:', workspace.id);
    const socket = io(apiBaseUrl, {
      auth: {
        token: accessToken,
      },
      query: {
        workspaceId: workspace.id,
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 10,
    });

    socket.on('connect', () => {
      setIsConnected(true);
      setReconnectAttempts(0);
      console.log('WebSocket connected');
    });

    socket.on('disconnect', (reason) => {
      setIsConnected(false);
      console.log('WebSocket disconnected:', reason);
    });

    socket.on('connect_error', (error: Error & { type?: string; description?: string }) => {
      console.error('WebSocket connection error:', error);
      console.error('Error details:', {
        message: error.message,
        type: error.type,
        description: error.description,
      });
      setIsConnected(false);
      setReconnectAttempts((prev) => prev + 1);
      
      // If token expired, try to refresh and reconnect
      if (error.message?.includes('expired') || error.message?.includes('jwt') || error.message?.toLowerCase().includes('unauthorized')) {
        console.log('WebSocket: Token expired or invalid, attempting refresh...');
        // Trigger token refresh by dispatching event (token refresh hook will handle it)
        if (typeof window !== 'undefined') {
          // Check if we can refresh the token
          const refreshToken = localStorage.getItem('refreshToken');
          if (refreshToken) {
            // Import refresh function dynamically to avoid circular dependency
            import('@/lib/refresh-token').then(({ refreshAccessToken }) => {
              refreshAccessToken().then(() => {
                console.log('WebSocket: Token refreshed, will reconnect automatically');
                // The token refresh event listener will handle reconnection
              }).catch((err) => {
                console.error('WebSocket: Failed to refresh token:', err);
              });
            }).catch((err) => {
              console.error('WebSocket: Failed to import refresh function:', err);
            });
          } else {
            console.warn('WebSocket: No refresh token available, cannot refresh');
          }
        }
      }
    });

    socket.on('connected', (data) => {
      console.log('WebSocket server confirmed connection:', data);
    });

    // Handle inbox events
    socket.on('inbox:new_message', (data: { conversationId: string; message: any }) => {
      console.log('New inbox message:', data);
      // Invalidate conversations and conversation detail queries
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation', data.conversationId] });
    });

    socket.on('inbox:message_sent', (data: { conversationId: string; message: any }) => {
      console.log('Message sent:', data);
      // Invalidate conversation detail to show the new message
      queryClient.invalidateQueries({ queryKey: ['conversation', data.conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    });

    // Handle campaign events
    socket.on('campaign:status_update', (data: { campaignId: string; status: string; [key: string]: any }) => {
      console.log('Campaign status update:', data);
      // Invalidate campaigns list and stats
      // Use predicate to match all campaign queries regardless of filters
      queryClient.invalidateQueries({ 
        predicate: (query) => query.queryKey[0] === 'campaigns'
      });
      queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
    });

    socket.on('campaign:progress_update', (data: {
      campaignId: string;
      sentCount: number;
      queuedCount: number;
      progressPercentage: number;
    }) => {
      console.log('Campaign progress update:', data);
      // Optimistically update the campaign in the cache
      queryClient.setQueryData(['campaigns'], (old: any) => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map((campaign: any) =>
            campaign.id === data.campaignId
              ? {
                  ...campaign,
                  sentCount: data.sentCount,
                  queuedCount: data.queuedCount,
                  progressPercentage: data.progressPercentage,
                }
              : campaign
          ),
        };
      });
    });

    // Handle message delivery events
    socket.on('message:delivered', (data: { messageId: string; campaignId?: string }) => {
      console.log('Message delivered:', data);
      // Invalidate campaigns to update delivery stats
      // Use predicate to match all campaign queries regardless of filters
      if (data.campaignId) {
        queryClient.invalidateQueries({ 
          predicate: (query) => query.queryKey[0] === 'campaigns'
        });
        queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      }
    });

    socket.on('message:read', (data: { messageId: string; campaignId?: string }) => {
      console.log('Message read:', data);
      // Invalidate campaigns to update read stats
      // Use predicate to match all campaign queries regardless of filters
      if (data.campaignId) {
        queryClient.invalidateQueries({ 
          predicate: (query) => query.queryKey[0] === 'campaigns'
        });
        queryClient.invalidateQueries({ queryKey: ['campaigns-stats'] });
      }
    });

    // Handle inbox message events
    socket.on('inbox:new_message', (data: {
      conversationId: string;
      message: any;
    }) => {
      console.log('Inbox message received:', data);
      // Invalidate conversation queries to show new messages
      queryClient.invalidateQueries({ 
        predicate: (query) => 
          query.queryKey[0] === 'conversation' || query.queryKey[0] === 'conversations'
      });
    });

    socket.on('inbox:message_sent', (data: {
      conversationId: string;
      message: any;
    }) => {
      console.log('Message sent event:', data);
      // Invalidate conversation queries to show sent messages
      queryClient.invalidateQueries({ 
        predicate: (query) => 
          query.queryKey[0] === 'conversation' || query.queryKey[0] === 'conversations'
      });
    });

    // Handle analytics updates
    socket.on('analytics:updated', (data: {
      workspaceId: string;
      type: 'campaign' | 'message' | 'contact';
    }) => {
      console.log('Analytics update received:', data);
      // Invalidate analytics queries when analytics are updated
      queryClient.invalidateQueries({ 
        predicate: (query) => 
          query.queryKey[0] === 'workspace-analytics' ||
          query.queryKey[0] === 'time-series-analytics' ||
          query.queryKey[0] === 'campaign-stats'
      });
    });

    // Handle notifications
    socket.on('notification', (data: {
      title: string;
      message: string;
      type?: 'info' | 'success' | 'warning' | 'error';
      data?: any;
    }) => {
      console.log('Notification received:', data);
      // You can integrate with a toast/notification system here
      // For now, we'll just log it
    });

    socketRef.current = socket;
  }, [accessToken, workspace?.id, queryClient]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  useEffect(() => {
    if (accessToken && workspace?.id) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [accessToken, workspace?.id, connect, disconnect]);

  // Listen for token refresh events and reconnect with new token
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleTokenRefresh = (event: Event) => {
      const customEvent = event as CustomEvent<{ accessToken: string; refreshToken: string }>;
      const { accessToken: newAccessToken } = customEvent.detail;
      
      // Always reconnect when token is refreshed (even if not currently connected)
      if (newAccessToken && workspace?.id) {
        console.log('WebSocket: Token refreshed, reconnecting...');
        // Disconnect if connected
        if (socketRef.current?.connected) {
          disconnect();
        }
        // Small delay to ensure disconnect completes, then reconnect
        setTimeout(() => {
          if (workspace?.id) {
            connect();
          }
        }, 500);
      }
    };

    window.addEventListener('auth:token-refreshed', handleTokenRefresh);
    return () => {
      window.removeEventListener('auth:token-refreshed', handleTokenRefresh);
    };
  }, [workspace?.id, connect, disconnect]);

  const emit = useCallback((event: string, data: any) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, data);
    } else {
      console.warn('WebSocket not connected, cannot emit:', event);
    }
  }, []);

  return {
    isConnected,
    socket: socketRef.current,
    emit,
    connect,
    disconnect,
    reconnectAttempts,
  };
}

