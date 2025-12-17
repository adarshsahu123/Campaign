import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { AutomationExecutionService } from './automation-execution.service';
import { AutomationTrigger } from '@viziqo/database';

@Injectable()
export class AutomationTriggerService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly executionService: AutomationExecutionService,
  ) {
    this.logger.setContext('AutomationTriggerService');
  }

  /**
   * Handle contact created event (called from ContactsService)
   */
  async handleContactCreated(contactId: string, workspaceId: string) {
    await this.triggerAutomations(
      workspaceId,
      AutomationTrigger.CONTACT_CREATED,
      contactId,
      { event: 'contact.created' },
    );
  }

  /**
   * Handle contact updated event (called from ContactsService)
   */
  async handleContactUpdated(contactId: string, workspaceId: string) {
    await this.triggerAutomations(
      workspaceId,
      AutomationTrigger.CONTACT_UPDATED,
      contactId,
      { event: 'contact.updated' },
    );
  }

  /**
   * Handle tag added event
   */
  async handleTagAdded(contactId: string, workspaceId: string, tagName: string) {
    await this.triggerAutomations(
      workspaceId,
      AutomationTrigger.TAG_ADDED,
      contactId,
      { event: 'tag.added', tagName },
    );
  }

  /**
   * Handle tag removed event
   */
  async handleTagRemoved(contactId: string, workspaceId: string, tagName: string) {
    await this.triggerAutomations(
      workspaceId,
      AutomationTrigger.TAG_REMOVED,
      contactId,
      { event: 'tag.removed', tagName },
    );
  }

  /**
   * Handle campaign opened event
   */
  async handleCampaignOpened(contactId: string, workspaceId: string, campaignId: string) {
    await this.triggerAutomations(
      workspaceId,
      AutomationTrigger.CAMPAIGN_OPENED,
      contactId,
      { event: 'campaign.opened', campaignId },
    );
  }

  /**
   * Handle campaign clicked event
   */
  async handleCampaignClicked(contactId: string, workspaceId: string, campaignId: string) {
    await this.triggerAutomations(
      workspaceId,
      AutomationTrigger.CAMPAIGN_CLICKED,
      contactId,
      { event: 'campaign.clicked', campaignId },
    );
  }

  /**
   * Handle WhatsApp reply event
   */
  async handleWhatsAppReplied(
    contactId: string,
    workspaceId: string,
    context?: {
      messageText?: string;
      messageType?: string;
      mediaUrl?: string | null;
      conversationId?: string;
    },
  ) {
    await this.triggerAutomations(
      workspaceId,
      AutomationTrigger.WA_REPLIED,
      contactId,
      {
        event: 'wa.replied',
        ...context,
      },
    );
  }

  /**
   * Trigger automations matching the trigger type
   */
  private async triggerAutomations(
    workspaceId: string,
    triggerType: AutomationTrigger,
    contactId: string,
    context: Record<string, any>,
  ) {
    const automations = await this.db.automation.findMany({
      where: {
        workspaceId,
        triggerType,
        status: 'ACTIVE',
      },
    });

    this.logger.log(
      `Found ${automations.length} active automations for trigger ${triggerType} in workspace ${workspaceId}`,
    );

    for (const automation of automations) {
      try {
        // Check trigger config if needed
        if (automation.triggerConfig) {
          const config = automation.triggerConfig as Record<string, any>;
          
          // Example: Filter by tag name
          if (config.tagName && context.tagName !== config.tagName) {
            continue;
          }

          // Example: Filter by segment
          if (config.segmentId) {
            // Check if contact is in segment
            // Placeholder - implement segment check
          }
        }

        await this.executionService.startRun(automation.id, contactId, context);
      } catch (error: any) {
        this.logger.error(
          `Failed to start automation ${automation.id} for contact ${contactId}: ${error.message}`,
        );
      }
    }
  }

  /**
   * Manually trigger an automation (for testing or manual triggers)
   */
  async triggerManually(automationId: string, contactId: string, context?: Record<string, any>) {
    const automation = await this.db.automation.findUnique({
      where: { id: automationId },
    });

    if (!automation) {
      throw new Error(`Automation ${automationId} not found`);
    }

    return this.executionService.startRun(automationId, contactId, context);
  }
}

