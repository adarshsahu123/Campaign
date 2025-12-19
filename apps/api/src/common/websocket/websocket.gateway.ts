import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  workspaceId?: string;
}

@WebSocketGateway({
  cors: {
    // Use FRONTEND_URL (single source of truth for frontend URL)
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/',
})
export class AppWebSocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AppWebSocketGateway.name);
  private readonly connectedClients = new Map<string, AuthenticatedSocket>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      // Extract token from handshake auth or query
      const token = 
        client.handshake.auth?.token || 
        client.handshake.query?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        this.logger.warn(`Client ${client.id} connected without token`);
        client.disconnect();
        return;
      }

      // Verify JWT token
      const payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });

      client.userId = payload.userId;
      client.workspaceId = payload.workspaceId || client.handshake.query?.workspaceId as string;

      // Join workspace room for targeted events
      if (client.workspaceId) {
        client.join(`workspace:${client.workspaceId}`);
      }
      
      // Join user room for personal notifications
      client.join(`user:${client.userId}`);

      this.connectedClients.set(client.id, client);
      this.logger.log(`Client connected: ${client.id}, User: ${client.userId}, Workspace: ${client.workspaceId}`);

      // Send connection confirmation
      client.emit('connected', {
        message: 'Connected to WebSocket server',
        userId: client.userId,
        workspaceId: client.workspaceId,
      });
    } catch (error: any) {
      this.logger.error(`Connection error for client ${client.id}:`, error.message);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.connectedClients.delete(client.id);
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  /**
   * Subscribe to workspace events
   */
  @SubscribeMessage('subscribe:workspace')
  handleWorkspaceSubscribe(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { workspaceId: string },
  ) {
    if (client.workspaceId === data.workspaceId || client.userId) {
      client.join(`workspace:${data.workspaceId}`);
      this.logger.log(`Client ${client.id} subscribed to workspace ${data.workspaceId}`);
      return { success: true, message: `Subscribed to workspace ${data.workspaceId}` };
    }
    return { success: false, message: 'Unauthorized' };
  }

  /**
   * Unsubscribe from workspace events
   */
  @SubscribeMessage('unsubscribe:workspace')
  handleWorkspaceUnsubscribe(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { workspaceId: string },
  ) {
    client.leave(`workspace:${data.workspaceId}`);
    this.logger.log(`Client ${client.id} unsubscribed from workspace ${data.workspaceId}`);
    return { success: true };
  }

  /**
   * Emit event to workspace
   */
  emitToWorkspace(workspaceId: string, event: string, data: any) {
    this.server.to(`workspace:${workspaceId}`).emit(event, data);
    this.logger.log(`Emitted ${event} to workspace ${workspaceId}`);
  }

  /**
   * Emit event to user
   */
  emitToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
    this.logger.log(`Emitted ${event} to user ${userId}`);
  }

  /**
   * Emit event to all connected clients
   */
  emitToAll(event: string, data: any) {
    this.server.emit(event, data);
    this.logger.log(`Emitted ${event} to all clients`);
  }
}

