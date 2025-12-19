import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { AutomationTriggerService } from '../automation-trigger.service';
import { AutomationTrigger } from '@viziqo/database';
// Date utilities (avoiding date-fns dependency for now)
const formatDate = (date: Date, formatStr: string) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return formatStr.replace('yyyy', String(year))
    .replace('MM', month)
    .replace('dd', day);
};

const isToday = (date: Date) => {
  const today = new Date();
  return date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();
};

const parseISO = (dateString: string) => {
  return new Date(dateString);
};

@Injectable()
export class DateMatchTriggerService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly triggerService: AutomationTriggerService,
  ) {
    this.logger.setContext('DateMatchTriggerService');
  }

  /**
   * Check for date matches daily at midnight (00:00 UTC)
   * This runs every day to check for birthdays, anniversaries, etc.
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async checkDateMatches() {
    this.logger.log('Checking for date match triggers...');

    try {
      // Find all active automations with DATE_MATCH trigger
      const automations = await this.db.automation.findMany({
        where: {
          triggerType: AutomationTrigger.DATE_MATCH,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          workspaceId: true,
          triggerConfig: true,
        },
      });

      this.logger.log(`Found ${automations.length} active date match automations`);

      for (const automation of automations) {
        try {
          const config = (automation.triggerConfig || {}) as {
            dateField?: string; // e.g., 'birthday', 'anniversary', 'customDate'
            dateType?: 'birthday' | 'anniversary' | 'custom';
            daysBefore?: number; // Trigger X days before the date
            daysAfter?: number; // Trigger X days after the date
          };

          const dateField = config.dateField || 'birthday';
          const dateType = config.dateType || 'birthday';
          const daysBefore = config.daysBefore || 0;
          const daysAfter = config.daysAfter || 0;

          // Get all contacts in the workspace
          const contacts = await this.db.contact.findMany({
            where: {
              workspaceId: automation.workspaceId,
              status: { not: 'SUPPRESSED' },
            },
            select: {
              id: true,
              customFields: true,
              birthday: true,
            },
          });

          const today = new Date();
          const matchedContacts: string[] = [];

          for (const contact of contacts) {
            let contactDate: Date | null = null;

            // Get the date based on dateType
            if (dateType === 'birthday' && contact.birthday) {
              contactDate = new Date(contact.birthday);
            } else if (dateType === 'custom' && contact.customFields) {
              const customFields = contact.customFields as Record<string, any>;
              const customDateValue = customFields[dateField];
              if (customDateValue) {
                contactDate = typeof customDateValue === 'string' 
                  ? parseISO(customDateValue) 
                  : new Date(customDateValue);
              }
            }

            if (!contactDate) {
              continue;
            }

            // Check if the date matches (considering daysBefore and daysAfter)
            const matchDate = new Date(contactDate);
            matchDate.setFullYear(today.getFullYear()); // Set to current year for comparison

            // Check if today matches the date (with offset)
            const checkDate = new Date(today);
            checkDate.setDate(checkDate.getDate() - daysBefore + daysAfter);

            if (isToday(matchDate) || 
                formatDate(matchDate, 'MM-dd') === formatDate(checkDate, 'MM-dd')) {
              matchedContacts.push(contact.id);
            }
          }

          this.logger.log(
            `Found ${matchedContacts.length} contacts matching date criteria for automation ${automation.id}`,
          );

          // Trigger automation for each matched contact
          for (const contactId of matchedContacts) {
            try {
              await this.triggerService.triggerManually(automation.id, contactId, {
                event: 'date.match',
                dateType,
                dateField,
                matchedDate: formatDate(today, 'yyyy-MM-dd'),
              });
            } catch (error: any) {
              this.logger.error(
                `Failed to trigger automation ${automation.id} for contact ${contactId}: ${error.message}`,
              );
            }
          }
        } catch (error: any) {
          this.logger.error(
            `Error processing date match automation ${automation.id}: ${error.message}`,
          );
        }
      }

      this.logger.log('Date match check completed');
    } catch (error: any) {
      this.logger.error(`Error in date match trigger check: ${error.message}`);
    }
  }

  /**
   * Manually trigger date match check (for testing)
   */
  async triggerDateMatches(automationId?: string) {
    if (automationId) {
      // Check specific automation
      const automation = await this.db.automation.findUnique({
        where: { id: automationId },
      });

      if (!automation || automation.triggerType !== AutomationTrigger.DATE_MATCH) {
        throw new Error('Automation not found or not a date match trigger');
      }

      // Process just this automation
      // (Reuse logic from checkDateMatches)
    } else {
      // Check all date match automations
      await this.checkDateMatches();
    }
  }
}

