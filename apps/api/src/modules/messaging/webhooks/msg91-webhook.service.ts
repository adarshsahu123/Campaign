import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';

@Injectable()
export class MSG91WebhookService {
  private readonly logger = new Logger(MSG91WebhookService.name);

  constructor(private readonly db: DatabaseService) {}

  async handleDeliveryReport(payload: any): Promise<void> {
    try {
      // MSG91 DLR format can vary, but typically includes:
      // - request_id (provider message ID)
      // - status (delivered, failed, etc.)
      // - reason (if failed)

      const requestId = payload.request_id || payload.id || payload.messageId;
      const status = payload.status || payload.delivery_status;
      const reason = payload.reason || payload.error || payload.failure_reason;

      if (!requestId) {
        this.logger.warn('No request_id found in MSG91 webhook');
        return;
      }

      // Find message by provider message ID
      const dbMessage = await this.db.message.findFirst({
        where: {
          providerMsgId: requestId,
        },
      });

      if (!dbMessage) {
        this.logger.warn(`Message not found for MSG91 requestId: ${requestId}`);
        return;
      }

      // Handle different statuses
      if (status === 'delivered' || status === 'DLVRD') {
        await this.db.message.update({
          where: { id: dbMessage.id },
          data: {
            status: MessageStatus.DELIVERED,
            deliveredAt: new Date(),
            metadata: {
              ...(payload.delivery_time && {
                deliveryTime: payload.delivery_time,
              }),
            },
          },
        });

        this.logger.log(`SMS ${dbMessage.id} delivered`);
      } else if (status === 'failed' || status === 'FAILED' || status === 'REJECTED') {
        await this.db.message.update({
          where: { id: dbMessage.id },
          data: {
            status: MessageStatus.FAILED,
            failedAt: new Date(),
            errorMessage: reason || 'SMS delivery failed',
            errorCode: payload.error_code || payload.code,
            metadata: {
              failureReason: reason,
              ...(payload.error_code && { errorCode: payload.error_code }),
            },
          },
        });

        this.logger.log(`SMS ${dbMessage.id} failed: ${reason}`);
      } else {
        this.logger.warn(`Unknown MSG91 status: ${status}`);
      }
    } catch (error: any) {
      this.logger.error('Error handling MSG91 webhook:', error);
      throw error;
    }
  }
}

