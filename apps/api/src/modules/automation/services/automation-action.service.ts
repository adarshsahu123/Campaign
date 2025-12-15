import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { MessageOrchestratorService, SendMessageJob } from '../../messaging/services/message-orchestrator.service';
import { Channel, MessageStatus } from '@viziqo/database';
// Action types (will be defined in database schema later)
type ActionType = 'SEND_EMAIL' | 'SEND_SMS' | 'SEND_WHATSAPP' | 'ADD_TAG' | 'REMOVE_TAG' | 'UPDATE_FIELD' | 'CALL_WEBHOOK' | 'ASSIGN_TO_AGENT';

@Injectable()
export class AutomationActionService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly messageOrchestrator: MessageOrchestratorService,
  ) {
    this.logger.setContext('AutomationActionService');
  }

  /**
   * Execute an action node
   */
  async executeAction(run: any, node: any) {
    const actionType = node.data.config?.actionType as ActionType;

    switch (actionType) {
      case 'SEND_EMAIL':
        await this.sendEmail(run, node);
        break;

      case 'SEND_SMS':
        await this.sendSMS(run, node);
        break;

      case 'SEND_WHATSAPP':
        await this.sendWhatsApp(run, node);
        break;

      case 'ADD_TAG':
        await this.addTag(run, node);
        break;

      case 'REMOVE_TAG':
        await this.removeTag(run, node);
        break;

      case 'UPDATE_FIELD':
        await this.updateField(run, node);
        break;

      case 'CALL_WEBHOOK':
        await this.callWebhook(run, node);
        break;

      default:
        this.logger.warn(`Unknown action type: ${actionType}`);
    }
  }

  private async sendEmail(run: any, node: any) {
    const contact = run.contact;
    const config = node.data.config || {};

    if (!contact.email) {
      throw new Error(`Contact ${contact.id} has no email address`);
    }

    // Create message record
    const message = await this.db.message.create({
      data: {
        contactId: contact.id,
        channel: Channel.EMAIL,
        status: MessageStatus.QUEUED,
        metadata: {
          automationId: run.automationId,
          runId: run.id,
          nodeId: node.id,
          automationName: run.automation.name,
        },
      },
    });

    // Prepare job
    const job: SendMessageJob = {
      messageId: message.id,
      workspaceId: run.automation.workspaceId,
      contactId: contact.id,
      channel: Channel.EMAIL,
      to: contact.email,
      subject: config.subject || 'Automated Email',
      content: config.content || config.templateId || '',
      variables: {
        firstName: contact.firstName || '',
        lastName: contact.lastName || '',
        email: contact.email,
      },
      metadata: {
        automationId: run.automationId,
        runId: run.id,
        nodeId: node.id,
      },
    };

    // Queue message
    await this.messageOrchestrator.queueMessage(job);

    this.logger.log(`Queued email via automation: ${message.id}`);
  }

  private async sendSMS(run: any, node: any) {
    const contact = run.contact;
    const config = node.data.config || {};

    if (!contact.phone) {
      throw new Error(`Contact ${contact.id} has no phone number`);
    }

    // Create message record
    const message = await this.db.message.create({
      data: {
        contactId: contact.id,
        channel: Channel.SMS,
        status: MessageStatus.QUEUED,
        metadata: {
          automationId: run.automationId,
          runId: run.id,
          nodeId: node.id,
          automationName: run.automation.name,
        },
      },
    });

    // Prepare job
    const job: SendMessageJob = {
      messageId: message.id,
      workspaceId: run.automation.workspaceId,
      contactId: contact.id,
      channel: Channel.SMS,
      to: contact.phone,
      content: config.content || config.templateId || '',
      dltTemplateId: config.dltTemplateId,
      variables: {
        firstName: contact.firstName || '',
        lastName: contact.lastName || '',
        phone: contact.phone,
      },
      metadata: {
        automationId: run.automationId,
        runId: run.id,
        nodeId: node.id,
      },
    };

    // Queue message
    await this.messageOrchestrator.queueMessage(job);

    this.logger.log(`Queued SMS via automation: ${message.id}`);
  }

  private async sendWhatsApp(run: any, node: any) {
    const contact = run.contact;
    const config = node.data.config || {};

    if (!contact.phone) {
      throw new Error(`Contact ${contact.id} has no phone number`);
    }

    // Create message record
    const message = await this.db.message.create({
      data: {
        contactId: contact.id,
        channel: Channel.WHATSAPP,
        status: MessageStatus.QUEUED,
        metadata: {
          automationId: run.automationId,
          runId: run.id,
          nodeId: node.id,
          automationName: run.automation.name,
        },
      },
    });

    // Prepare job
    const job: SendMessageJob = {
      messageId: message.id,
      workspaceId: run.automation.workspaceId,
      contactId: contact.id,
      channel: Channel.WHATSAPP,
      to: contact.phone,
      templateId: config.templateId,
      templateName: config.templateName,
      content: config.content || {},
      variables: {
        firstName: contact.firstName || '',
        lastName: contact.lastName || '',
        phone: contact.phone,
      },
      metadata: {
        automationId: run.automationId,
        runId: run.id,
        nodeId: node.id,
      },
    };

    // Queue message
    await this.messageOrchestrator.queueMessage(job);

    this.logger.log(`Queued WhatsApp via automation: ${message.id}`);
  }

  private async addTag(run: any, node: any) {
    const contact = run.contact;
    const tagName = node.data.config?.tagName;

    if (!tagName) {
      throw new Error('Tag name is required for ADD_TAG action');
    }

    // Add tag to contact (assuming tags are stored as JSON array or separate table)
    // This is a placeholder - actual implementation depends on your tag system
    this.logger.log(`Adding tag "${tagName}" to contact ${contact.id}`);
  }

  private async removeTag(run: any, node: any) {
    const contact = run.contact;
    const tagName = node.data.config?.tagName;

    if (!tagName) {
      throw new Error('Tag name is required for REMOVE_TAG action');
    }

    this.logger.log(`Removing tag "${tagName}" from contact ${contact.id}`);
  }

  private async updateField(run: any, node: any) {
    const contact = run.contact;
    const field = node.data.config?.field;
    const value = node.data.config?.value;

    if (!field) {
      throw new Error('Field name is required for UPDATE_FIELD action');
    }

    await this.db.contact.update({
      where: { id: contact.id },
      data: {
        [field]: value,
      },
    });

    this.logger.log(`Updated field "${field}" for contact ${contact.id}`);
  }

  private async callWebhook(run: any, node: any) {
    const config = node.data.config || {};
    const webhookUrl = config.webhookUrl;

    if (!webhookUrl) {
      throw new Error('Webhook URL is required for CALL_WEBHOOK action');
    }

    // Make HTTP request to webhook
    // This would use axios or fetch
    this.logger.log(`Calling webhook: ${webhookUrl}`);
    // Placeholder - implement actual webhook call
  }
}

