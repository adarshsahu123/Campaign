import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { MessageOrchestratorService, SendMessageJob } from '../../messaging/services/message-orchestrator.service';
import { Channel, MessageStatus } from '@viziqo/database';
import axios from 'axios';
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
    const workspace = await this.db.workspace.findUnique({
      where: { id: run.automation.workspaceId },
      select: { name: true },
    });

    const applyMergeTags = (input?: string | null): string => {
      const raw = String(input || '');
      const vars: Record<string, string> = {
        firstName: contact.firstName || '',
        lastName: contact.lastName || '',
        email: contact.email || '',
        phone: contact.phone || '',
        companyName: workspace?.name || '',
      };

      let out = raw;
      for (const [key, value] of Object.entries(vars)) {
        out = out.replace(new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g'), value);
      }
      return out;
    };

    this.logger.log(`📧 Sending email from node ${node.id} - ${node.data?.label || 'No label'}`);
    this.logger.log(`   Subject: ${config.subject || 'No subject'}`);
    this.logger.log(`   Template: ${config.templateName || 'No template'}`);
    this.logger.log(`   Has content: ${!!config.content}`);
    this.logger.log(`   To: ${contact.email}`);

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
    const renderedSubject = applyMergeTags(config.subject || 'Automated Email');
    let renderedContent: any = config.content || config.templateId || '';
    if (typeof renderedContent === 'string') {
      renderedContent = applyMergeTags(renderedContent);
    } else if (renderedContent && typeof renderedContent === 'object') {
      if (typeof renderedContent.html === 'string') {
        renderedContent = { ...renderedContent, html: applyMergeTags(renderedContent.html) };
      }
      if (typeof renderedContent.text === 'string') {
        renderedContent = { ...renderedContent, text: applyMergeTags(renderedContent.text) };
      }
    }

    const job: SendMessageJob = {
      messageId: message.id,
      workspaceId: run.automation.workspaceId,
      contactId: contact.id,
      channel: Channel.EMAIL,
      to: contact.email,
      subject: renderedSubject,
      content: renderedContent,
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

    // Get current tags
    const currentContact = await this.db.contact.findUnique({
      where: { id: contact.id },
      select: { tags: true },
    });

    const existingTags = currentContact?.tags || [];
    
    // Only add if not already present
    if (!existingTags.includes(tagName)) {
      const newTags = [...existingTags, tagName];
      await this.db.contact.update({
        where: { id: contact.id },
        data: {
          tags: newTags,
        },
      });

      this.logger.log(`Added tag "${tagName}" to contact ${contact.id}`);
    } else {
      this.logger.log(`Tag "${tagName}" already exists on contact ${contact.id}`);
    }
  }

  private async removeTag(run: any, node: any) {
    const contact = run.contact;
    const tagName = node.data.config?.tagName;

    if (!tagName) {
      throw new Error('Tag name is required for REMOVE_TAG action');
    }

    // Get current tags
    const currentContact = await this.db.contact.findUnique({
      where: { id: contact.id },
      select: { tags: true },
    });

    const existingTags = currentContact?.tags || [];
    
    // Remove tag if present
    if (existingTags.includes(tagName)) {
      const newTags = existingTags.filter((t: string) => t !== tagName);
      await this.db.contact.update({
        where: { id: contact.id },
        data: {
          tags: newTags,
        },
      });

      this.logger.log(`Removed tag "${tagName}" from contact ${contact.id}`);
    } else {
      this.logger.log(`Tag "${tagName}" not found on contact ${contact.id}`);
    }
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
    const method = config.method || 'POST';
    const headers = config.headers || {};
    const timeout = config.timeout || 30000; // 30 seconds default

    if (!webhookUrl) {
      throw new Error('Webhook URL is required for CALL_WEBHOOK action');
    }

    // Prepare payload
    const payload = {
      event: 'automation.action',
      automationId: run.automationId,
      automationName: run.automation.name,
      runId: run.id,
      contactId: run.contactId,
      contact: {
        id: run.contact.id,
        email: run.contact.email,
        phone: run.contact.phone,
        firstName: run.contact.firstName,
        lastName: run.contact.lastName,
      },
      nodeId: node.id,
      nodeType: node.type,
      timestamp: new Date().toISOString(),
      context: run.context || {},
    };

    try {
      // Use axios for webhook call with timeout
      const response = await axios({
        method: method as any,
        url: webhookUrl,
        data: payload,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        timeout,
      });

      this.logger.log(`Successfully called webhook: ${webhookUrl} (status: ${response.status})`);
    } catch (error: any) {
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        throw new Error(`Webhook call timed out after ${timeout}ms`);
      }
      if (error.response) {
        throw new Error(`Webhook returned status ${error.response.status}: ${error.response.statusText}`);
      }
      throw new Error(`Webhook call failed: ${error.message || 'Unknown error'}`);
    }
  }
}

