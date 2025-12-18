import { Injectable } from '@nestjs/common';
import { AutomationTrigger } from '@viziqo/database';

export interface AutomationTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  graph: {
    nodes: any[];
    edges: any[];
  };
  triggerType: AutomationTrigger;
  triggerConfig?: Record<string, any>;
}

@Injectable()
export class AutomationTemplatesService {
  getTemplates(): AutomationTemplate[] {
    return [
      {
        id: 'welcome-email',
        name: 'Welcome Email Series',
        description: 'Send a welcome email when a new contact is created',
        category: 'Onboarding',
        triggerType: AutomationTrigger.CONTACT_CREATED,
        graph: {
          nodes: [
            {
              id: 'trigger-1',
              type: 'trigger',
              position: { x: 250, y: 50 },
              data: {
                label: 'New Contact',
                description: 'Triggered when a contact is created',
                config: { triggerType: 'CONTACT_CREATED' },
              },
            },
            {
              id: 'action-1',
              type: 'action',
              position: { x: 250, y: 200 },
              data: {
                label: 'Send Welcome Email',
                description: 'Send welcome email to new contact',
                config: {
                  actionType: 'SEND_EMAIL',
                  templateName: 'Welcome Email',
                  subject: 'Welcome to {{companyName}}! 🎉',
                  content: '', // Will be populated from template
                },
              },
            },
          ],
          edges: [
            {
              id: 'edge-1',
              source: 'trigger-1',
              target: 'action-1',
            },
          ],
        },
      },
      {
        id: 'birthday-reminder',
        name: 'Birthday Automation',
        description: 'Send birthday wishes on contact birthdays',
        category: 'Engagement',
        triggerType: AutomationTrigger.DATE_MATCH,
        triggerConfig: {
          dateField: 'birthday',
          matchType: 'birthday',
        },
        graph: {
          nodes: [
            {
              id: 'trigger-1',
              type: 'trigger',
              position: { x: 250, y: 50 },
              data: {
                label: 'Birthday Match',
                description: 'Triggered on contact birthday',
                config: { triggerType: 'DATE_MATCH' },
              },
            },
            {
              id: 'action-1',
              type: 'action',
              position: { x: 250, y: 200 },
              data: {
                label: 'Send Birthday Email',
                description: 'Send birthday wishes',
                config: {
                  actionType: 'SEND_EMAIL',
                  templateName: 'Birthday Wishes',
                  subject: 'Happy Birthday, {{firstName}}! 🎂🎉',
                  content: '', // Will be populated from template
                },
              },
            },
          ],
          edges: [
            {
              id: 'edge-1',
              source: 'trigger-1',
              target: 'action-1',
            },
          ],
        },
      },
      {
        id: 'tag-based-nurture',
        name: 'Tag-Based Nurture Sequence',
        description: 'Send nurture emails when a specific tag is added',
        category: 'Nurture',
        triggerType: AutomationTrigger.TAG_ADDED,
        triggerConfig: {
          tagName: 'lead',
        },
        graph: {
          nodes: [
            {
              id: 'trigger-1',
              type: 'trigger',
              position: { x: 250, y: 50 },
              data: {
                label: 'Tag Added: Lead',
                description: 'Triggered when "lead" tag is added',
                config: { triggerType: 'TAG_ADDED' },
              },
            },
            {
              id: 'action-1',
              type: 'action',
              position: { x: 250, y: 200 },
              data: {
                label: 'Send Day 1 Email',
                description: 'First email in nurture sequence',
                config: {
                  actionType: 'SEND_EMAIL',
                  templateName: 'Welcome Email',
                  subject: 'Welcome to {{companyName}}! 🎉',
                  content: '', // Will be populated from template
                },
              },
            },
            {
              id: 'delay-1',
              type: 'delay',
              position: { x: 250, y: 350 },
              data: {
                label: 'Wait 3 Days',
                config: {
                  durationValue: 3,
                  durationUnit: 'days',
                },
              },
            },
            {
              id: 'action-2',
              type: 'action',
              position: { x: 250, y: 500 },
              data: {
                label: 'Send Day 4 Email',
                description: 'Follow-up email',
                config: {
                  actionType: 'SEND_EMAIL',
                  templateName: 'Newsletter - Modern',
                  subject: '📰 Your Weekly Update from {{companyName}}',
                  content: '', // Will be populated from template
                },
              },
            },
          ],
          edges: [
            {
              id: 'edge-1',
              source: 'trigger-1',
              target: 'action-1',
            },
            {
              id: 'edge-2',
              source: 'action-1',
              target: 'delay-1',
            },
            {
              id: 'edge-3',
              source: 'delay-1',
              target: 'action-2',
            },
          ],
        },
      },
      {
        id: 'abandoned-cart',
        name: 'Abandoned Cart Reminder',
        description: 'Remind contacts about abandoned carts',
        category: 'E-commerce',
        triggerType: AutomationTrigger.WEBHOOK,
        triggerConfig: {
          webhookEvent: 'cart.abandoned',
        },
        graph: {
          nodes: [
            {
              id: 'trigger-1',
              type: 'trigger',
              position: { x: 250, y: 50 },
              data: {
                label: 'Cart Abandoned',
                description: 'Triggered via webhook',
                config: { triggerType: 'WEBHOOK' },
              },
            },
            {
              id: 'delay-1',
              type: 'delay',
              position: { x: 250, y: 200 },
              data: {
                label: 'Wait 1 Hour',
                config: {
                  durationValue: 1,
                  durationUnit: 'hours',
                },
              },
            },
            {
              id: 'action-1',
              type: 'action',
              position: { x: 250, y: 350 },
              data: {
                label: 'Send Reminder Email',
                description: 'Remind about abandoned cart',
                config: {
                  actionType: 'SEND_EMAIL',
                  templateName: 'Promotional Offer',
                  subject: '🔥 Special Offer: {{discount}}% OFF for You!',
                  content: '', // Will be populated from template
                },
              },
            },
          ],
          edges: [
            {
              id: 'edge-1',
              source: 'trigger-1',
              target: 'delay-1',
            },
            {
              id: 'edge-2',
              source: 'delay-1',
              target: 'action-1',
            },
          ],
        },
      },
      {
        id: 're-engagement',
        name: 'Re-engagement Campaign',
        description: 'Re-engage inactive contacts',
        category: 'Retention',
        triggerType: AutomationTrigger.CAMPAIGN_OPENED,
        graph: {
          nodes: [
            {
              id: 'trigger-1',
              type: 'trigger',
              position: { x: 250, y: 50 },
              data: {
                label: 'Campaign Opened',
                description: 'Contact opened a campaign',
                config: { triggerType: 'CAMPAIGN_OPENED' },
              },
            },
            {
              id: 'branch-1',
              type: 'branch',
              position: { x: 250, y: 200 },
              data: {
                label: 'Check Engagement',
                description: 'Check if contact is engaged',
                config: {
                  condition: 'opened_campaign',
                },
              },
            },
            {
              id: 'action-1',
              type: 'action',
              position: { x: 100, y: 350 },
              data: {
                label: 'Add to Engaged',
                description: 'Tag as engaged',
                config: {
                  actionType: 'ADD_TAG',
                  tagName: 'engaged',
                },
              },
            },
            {
              id: 'action-2',
              type: 'action',
              position: { x: 400, y: 350 },
              data: {
                label: 'Send Re-engagement',
                description: 'Send re-engagement email',
                config: {
                  actionType: 'SEND_EMAIL',
                  templateName: 'Thank You Email',
                  subject: 'Thank You, {{firstName}}! 💙',
                  content: '', // Will be populated from template
                },
              },
            },
          ],
          edges: [
            {
              id: 'edge-1',
              source: 'trigger-1',
              target: 'branch-1',
            },
            {
              id: 'edge-2',
              source: 'branch-1',
              target: 'action-1',
              sourceHandle: 'true',
            },
            {
              id: 'edge-3',
              source: 'branch-1',
              target: 'action-2',
              sourceHandle: 'false',
            },
          ],
        },
      },
    ];
  }

  getTemplateById(id: string): AutomationTemplate | undefined {
    return this.getTemplates().find((t) => t.id === id);
  }

  getTemplatesByCategory(category: string): AutomationTemplate[] {
    return this.getTemplates().filter((t) => t.category === category);
  }
}






