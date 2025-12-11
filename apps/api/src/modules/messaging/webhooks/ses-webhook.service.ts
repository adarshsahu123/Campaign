import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { MessageStatus, Message } from '@viziqo/database';

@Injectable()
export class SESWebhookService {
  private readonly logger = new Logger(SESWebhookService.name);

  constructor(private readonly db: DatabaseService) {}

  async handleNotification(payload: any): Promise<void> {
    try {
      this.logger.log('=== SES Webhook Received ===');
      this.logger.log(`Payload type: ${typeof payload.Message}`);
      
      // Parse SNS message
      const message = JSON.parse(payload.Message || payload);
      const notificationType = message.eventType || message.notificationType; // SES uses 'eventType'

      this.logger.log(`Notification Type: ${notificationType}`);

      // Extract message ID from SES notification
      const mail = message.mail || {};
      const messageId = mail.messageId;

      this.logger.log(`SES Message ID: ${messageId}`);
      this.logger.log(`Full mail object keys: ${Object.keys(mail).join(', ')}`);

      if (!messageId) {
        this.logger.warn('No messageId found in SES notification');
        this.logger.warn(`Full payload: ${JSON.stringify(payload, null, 2)}`);
        return;
      }

      // Check if this is a test email (skip webhook processing for test emails)
      const subject = mail.commonHeaders?.subject || '';
      if (subject.startsWith('[TEST]')) {
        this.logger.log(`🧪 Test email detected (subject: ${subject}) - skipping webhook processing`);
        return;
      }

      // Find message by provider message ID
      this.logger.log(`Looking up message with providerMsgId: ${messageId}`);
      
      const dbMessage = await this.db.message.findFirst({
        where: {
          providerMsgId: messageId,
        },
      });

      if (!dbMessage) {
        this.logger.warn(`❌ Message not found for SES messageId: ${messageId}`);
        
        // Try to find by other fields for debugging
        const allMessages = await this.db.message.findMany({
          take: 5,
          orderBy: { queuedAt: 'desc' },
          select: {
            id: true,
            providerMsgId: true,
            status: true,
            contactId: true,
            queuedAt: true,
          },
        });
        
        this.logger.warn(`Recent messages in DB:`);
        allMessages.forEach((m: Message) => {
          this.logger.warn(`  - ID: ${m.id}, providerMsgId: ${m.providerMsgId || 'NULL'}, status: ${m.status}`);
        });
        
        return;
      }

      this.logger.log(`✅ Found message: ${dbMessage.id} (status: ${dbMessage.status})`);

      // Handle different notification types
      switch (notificationType) {
        case 'Send':
          // Send event - just confirms email was accepted by SES
          this.logger.log(`Message ${dbMessage.id} sent (accepted by SES)`);
          // Status is already SENT, no update needed
          break;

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
          this.logger.warn(`Message object keys: ${Object.keys(message).join(', ')}`);
      }
      
      this.logger.log('=== SES Webhook Processed ===');
    } catch (error: any) {
      this.logger.error('❌ Error handling SES notification:', error);
      this.logger.error(`Error stack: ${error.stack}`);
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

    // Update campaign delivered count
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: {
          delivered: { increment: 1 },
        },
      });
    }

    this.logger.log(`✅ Message ${messageId} delivered`);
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

    // Update campaign bounced count
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true, contactId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: {
          bounced: { increment: 1 },
        },
      });
    }

    // Update contact bounce status
    if (message && bounceType === 'Permanent') {
      await this.db.contact.update({
        where: { id: message.contactId },
        data: {
          bouncedAt: new Date(),
          status: 'BOUNCED',
        },
      });
    }

    this.logger.log(`⚠️ Message ${messageId} bounced: ${bounceType} - ${bounceSubType}`);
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

    // Update campaign complained count
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true, contactId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: {
          complained: { increment: 1 },
        },
      });
    }

    // Update contact - mark as unsubscribed
    if (message) {
      await this.db.contact.update({
        where: { id: message.contactId },
        data: {
          unsubscribedAt: new Date(),
          consentEmail: false,
        },
      });
    }

    this.logger.log(`⚠️ Message ${messageId} complaint received`);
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

    // Update campaign opened count
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: {
          opened: { increment: 1 },
        },
      });
    }

    this.logger.log(`✅ Message ${messageId} opened`);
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

    // Update campaign clicked count
    const message = await this.db.message.findUnique({
      where: { id: messageId },
      select: { campaignId: true },
    });

    if (message?.campaignId) {
      await this.db.campaign.update({
        where: { id: message.campaignId },
        data: {
          clicked: { increment: 1 },
        },
      });
    }

    this.logger.log(`✅ Message ${messageId} clicked`);
  }
}

