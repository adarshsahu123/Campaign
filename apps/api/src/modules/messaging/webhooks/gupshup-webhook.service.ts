import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';

@Injectable()
export class GupshupWebhookService {
  private readonly logger = new Logger(GupshupWebhookService.name);

  constructor(private readonly db: DatabaseService) {}

  async handleWebhook(payload: any): Promise<void> {
    try {
      // Gupshup webhook format can vary
      // Common fields: messageId, status, timestamp, etc.

      const messageId = payload.messageId || payload.id || payload.msgId;
      const status = payload.status || payload.event;
      const timestamp = payload.timestamp || payload.time;

      if (!messageId) {
        this.logger.warn('No messageId found in Gupshup webhook');
        return;
      }

      // Find message by provider message ID
      const dbMessage = await this.db.message.findFirst({
        where: {
          providerMsgId: messageId,
        },
      });

      if (!dbMessage) {
        this.logger.warn(`Message not found for Gupshup messageId: ${messageId}`);
        return;
      }

      // Handle different statuses
      switch (status?.toLowerCase()) {
        case 'delivered':
        case 'sent':
          await this.db.message.update({
            where: { id: dbMessage.id },
            data: {
              status: MessageStatus.DELIVERED,
              deliveredAt: timestamp ? new Date(timestamp) : new Date(),
            },
          });
          this.logger.log(`WhatsApp ${dbMessage.id} delivered`);
          break;

        case 'read':
          await this.db.message.update({
            where: { id: dbMessage.id },
            data: {
              metadata: {
                readAt: timestamp ? new Date(timestamp) : new Date(),
              },
            },
          });
          this.logger.log(`WhatsApp ${dbMessage.id} read`);
          break;

        case 'failed':
        case 'rejected':
          await this.db.message.update({
            where: { id: dbMessage.id },
            data: {
              status: MessageStatus.FAILED,
              failedAt: timestamp ? new Date(timestamp) : new Date(),
              errorMessage: payload.reason || payload.error || 'WhatsApp delivery failed',
              errorCode: payload.errorCode || payload.code,
            },
          });
          this.logger.log(`WhatsApp ${dbMessage.id} failed: ${payload.reason || payload.error}`);
          break;

        case 'replied':
          // Handle inbound reply (for inbox feature)
          // This will be handled by the inbox module later
          this.logger.log(`WhatsApp ${dbMessage.id} replied`);
          break;

        default:
          this.logger.warn(`Unknown Gupshup status: ${status}`);
      }
    } catch (error: any) {
      this.logger.error('Error handling Gupshup webhook:', error);
      throw error;
    }
  }
}

