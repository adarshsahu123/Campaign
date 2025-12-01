import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus } from '@viziqo/database';

@Injectable()
export class SESWebhookService {
  private readonly logger = new Logger(SESWebhookService.name);

  constructor(private readonly db: DatabaseService) {}

  async handleNotification(payload: any): Promise<void> {
    try {
      // Parse SNS message
      const message = JSON.parse(payload.Message || payload);
      const notificationType = message.notificationType;

      // Extract message ID from SES notification
      const mail = message.mail || {};
      const messageId = mail.messageId;

      if (!messageId) {
        this.logger.warn('No messageId found in SES notification');
        return;
      }

      // Find message by provider message ID
      const dbMessage = await this.db.message.findFirst({
        where: {
          providerMsgId: messageId,
        },
      });

      if (!dbMessage) {
        this.logger.warn(`Message not found for SES messageId: ${messageId}`);
        return;
      }

      // Handle different notification types
      switch (notificationType) {
        case 'Delivery':
          await this.handleDelivery(dbMessage.id, message);
          break;

        case 'Bounce':
          await this.handleBounce(dbMessage.id, message);
          break;

        case 'Complaint':
          await this.handleComplaint(dbMessage.id, message);
          break;

        case 'Open':
          await this.handleOpen(dbMessage.id, message);
          break;

        case 'Click':
          await this.handleClick(dbMessage.id, message);
          break;

        default:
          this.logger.warn(`Unknown SES notification type: ${notificationType}`);
      }
    } catch (error: any) {
      this.logger.error('Error handling SES notification:', error);
      throw error;
    }
  }

  private async handleDelivery(messageId: string, notification: any): Promise<void> {
    await this.db.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.DELIVERED,
        deliveredAt: new Date(notification.delivery?.timestamp || new Date()),
        metadata: {
          ...(notification.delivery?.smtpResponse && {
            smtpResponse: notification.delivery.smtpResponse,
          }),
        },
      },
    });

    this.logger.log(`Message ${messageId} delivered`);
  }

  private async handleBounce(messageId: string, notification: any): Promise<void> {
    const bounce = notification.bounce || {};
    const bounceType = bounce.bounceType || 'Unknown';
    const bounceSubType = bounce.bounceSubType || 'Unknown';

    await this.db.message.update({
      where: { id: messageId },
      data: {
        status: MessageStatus.BOUNCED,
        bouncedAt: new Date(notification.bounce?.timestamp || new Date()),
        errorMessage: `Bounce: ${bounceType} - ${bounceSubType}`,
        metadata: {
          bounceType,
          bounceSubType,
          bounceRecipients: bounce.bouncedRecipients || [],
        },
      },
    });

    // Update contact bounce status
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { contactId: true },
    });

    if (message && bounceType === 'Permanent') {
      await this.db.contact.update({
        where: { id: message.contactId },
        data: {
          bouncedAt: new Date(),
          status: 'BOUNCED',
        },
      });
    }

    this.logger.log(`Message ${messageId} bounced: ${bounceType} - ${bounceSubType}`);
  }

  private async handleComplaint(messageId: string, notification: any): Promise<void> {
    const complaint = notification.complaint || {};

    await this.db.message.update({
      where: { id: messageId },
      data: {
        metadata: {
          complaintType: complaint.complaintFeedbackType || 'Unknown',
          complaintRecipients: complaint.complainedRecipients || [],
        },
      },
    });

    // Update contact - mark as unsubscribed
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { contactId: true },
    });

    if (message) {
      await this.db.contact.update({
        where: { id: message.contactId },
        data: {
          unsubscribedAt: new Date(),
          consentEmail: false,
        },
      });
    }

    this.logger.log(`Message ${messageId} complaint received`);
  }

  private async handleOpen(messageId: string, notification: any): Promise<void> {
    await this.db.message.update({
      where: { id: messageId },
      data: {
        openedAt: new Date(notification.open?.timestamp || new Date()),
        metadata: {
          ...(notification.open?.ipAddress && {
            openIp: notification.open.ipAddress,
          }),
          ...(notification.open?.userAgent && {
            openUserAgent: notification.open.userAgent,
          }),
        },
      },
    });

    this.logger.log(`Message ${messageId} opened`);
  }

  private async handleClick(messageId: string, notification: any): Promise<void> {
    await this.db.message.update({
      where: { id: messageId },
      data: {
        clickedAt: new Date(notification.click?.timestamp || new Date()),
        metadata: {
          ...(notification.click?.link && {
            clickedLink: notification.click.link,
          }),
          ...(notification.click?.ipAddress && {
            clickIp: notification.click.ipAddress,
          }),
        },
      },
    });

    this.logger.log(`Message ${messageId} clicked`);
  }
}

