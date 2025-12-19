import { Injectable, Logger } from '@nestjs/common';
import { AppWebSocketGateway } from './websocket.gateway';

export interface WebSocketEvent {
  type: 'inbox:new_message' | 'inbox:message_sent' | 'campaign:status_update' | 'campaign:progress_update' | 'notification' | 'message:delivered' | 'message:read';
  data: any;
  workspaceId?: string;
  userId?: string;
}

@Injectable()
export class WebSocketService {
  private readonly logger = new Logger(WebSocketService.name);

  constructor(
    private readonly gateway: AppWebSocketGateway,
  ) {}

  /**
   * Emit new inbox message event
   */
  emitInboxMessage(workspaceId: string, conversationId: string, message: any) {
    this.gateway.emitToWorkspace(workspaceId, 'inbox:new_message', {
      conversationId,
      message,
    });
    this.logger.log(`Emitted inbox:new_message for conversation ${conversationId}`);
  }

  /**
   * Emit message sent event (reply sent)
   */
  emitMessageSent(workspaceId: string, conversationId: string, message: any) {
    this.gateway.emitToWorkspace(workspaceId, 'inbox:message_sent', {
      conversationId,
      message,
    });
  }

  /**
   * Emit campaign status update
   */
  emitCampaignStatusUpdate(workspaceId: string, campaignId: string, status: string, data?: any) {
    this.gateway.emitToWorkspace(workspaceId, 'campaign:status_update', {
      campaignId,
      status,
      ...data,
    });
    this.logger.log(`Emitted campaign:status_update for campaign ${campaignId}`);
  }

  /**
   * Emit campaign progress update
   */
  emitCampaignProgress(workspaceId: string, campaignId: string, progress: {
    sentCount: number;
    queuedCount: number;
    progressPercentage: number;
  }) {
    this.gateway.emitToWorkspace(workspaceId, 'campaign:progress_update', {
      campaignId,
      ...progress,
    });
  }

  /**
   * Emit message delivered event
   */
  emitMessageDelivered(workspaceId: string, messageId: string, campaignId?: string) {
    this.gateway.emitToWorkspace(workspaceId, 'message:delivered', {
      messageId,
      campaignId,
    });
  }

  /**
   * Emit message read event
   */
  emitMessageRead(workspaceId: string, messageId: string, campaignId?: string) {
    this.gateway.emitToWorkspace(workspaceId, 'message:read', {
      messageId,
      campaignId,
    });
  }

  /**
   * Emit notification
   */
  emitNotification(userId: string, notification: {
    title: string;
    message: string;
    type?: 'info' | 'success' | 'warning' | 'error';
    data?: any;
  }) {
    this.gateway.emitToUser(userId, 'notification', notification);
  }

  /**
   * Emit conversation assignment event
   */
  emitConversationAssigned(workspaceId: string, conversationId: string, assignedTo: string | null) {
    this.gateway.emitToWorkspace(workspaceId, 'conversation:assigned', {
      conversationId,
      assignedTo,
    });
    this.logger.log(`Emitted conversation:assigned for conversation ${conversationId}`);
  }
}

