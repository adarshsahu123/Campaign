import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { DatabaseService } from '@/common/database/database.service';
import { WATemplateCategory, WATemplateStatus } from '@viziqo/database';

interface MetaTemplateComponent {
  type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS';
  format?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  text?: string;
  example?: {
    header_text?: string[];
    body_text?: string[][];
  };
  buttons?: Array<{
    type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
    text: string;
    url?: string;
    phone_number?: string;
  }>;
}

interface MetaTemplate {
  name: string;
  language: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED';
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  id: string;
  components: MetaTemplateComponent[];
  quality_score?: {
    score: string;
  };
  rejection_reason?: string;
}

interface MetaTemplatesResponse {
  data: MetaTemplate[];
  paging?: {
    cursors?: {
      before?: string;
      after?: string;
    };
    next?: string;
  };
}

@Injectable()
export class MetaTemplateService {
  private readonly logger = new Logger(MetaTemplateService.name);
  private readonly client: AxiosInstance;
  private readonly accessToken: string;
  private readonly businessAccountId: string;
  private readonly apiVersion: string;
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly db: DatabaseService,
  ) {
    this.accessToken = this.configService.get<string>('META_WHATSAPP_ACCESS_TOKEN') || '';
    this.businessAccountId = this.configService.get<string>('META_WHATSAPP_BUSINESS_ACCOUNT_ID') || '';
    this.apiVersion = this.configService.get<string>('META_API_VERSION') || 'v21.0';
    this.baseUrl = `https://graph.facebook.com/${this.apiVersion}`;

    if (!this.accessToken || !this.businessAccountId) {
      this.logger.warn('Meta WhatsApp credentials not configured. Template sync will not work.');
    }

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });
  }

  /**
   * Fetch all templates from Meta API
   */
  async fetchTemplatesFromMeta(status?: 'APPROVED' | 'PENDING' | 'REJECTED'): Promise<MetaTemplate[]> {
    try {
      if (!this.accessToken || !this.businessAccountId) {
        throw new Error('Meta WhatsApp credentials not configured');
      }

      const templates: MetaTemplate[] = [];
      let nextUrl: string | undefined = `/${this.businessAccountId}/message_templates`;

      // Add status filter if provided
      if (status) {
        nextUrl += `?status=${status}`;
      }

      // Paginate through all templates
      while (nextUrl) {
        const response: { data: MetaTemplatesResponse } = await this.client.get<MetaTemplatesResponse>(nextUrl);
        templates.push(...response.data.data);

        // Check if there's a next page
        if (response.data.paging?.next) {
          // Extract the next URL (remove base URL)
          const nextPath: string = response.data.paging.next.replace(this.baseUrl, '');
          nextUrl = nextPath;
        } else {
          nextUrl = undefined;
        }
      }

      this.logger.log(`Fetched ${templates.length} templates from Meta`);
      return templates;
    } catch (error: any) {
      this.logger.error('Error fetching templates from Meta:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Sync templates from Meta to database
   */
  async syncTemplates(workspaceId: string, status?: 'APPROVED' | 'PENDING' | 'REJECTED'): Promise<{
    synced: number;
    updated: number;
    created: number;
  }> {
    try {
      const metaTemplates = await this.fetchTemplatesFromMeta(status);
      let created = 0;
      let updated = 0;

      for (const metaTemplate of metaTemplates) {
        // Extract template components
        const headerComponent = metaTemplate.components.find(c => c.type === 'HEADER');
        const bodyComponent = metaTemplate.components.find(c => c.type === 'BODY');
        const footerComponent = metaTemplate.components.find(c => c.type === 'FOOTER');
        const buttonsComponent = metaTemplate.components.find(c => c.type === 'BUTTONS');

        // Extract variables from body text (e.g., {{1}}, {{2}})
        const variables: string[] = [];
        if (bodyComponent?.text) {
          const matches = bodyComponent.text.match(/\{\{(\d+)\}\}/g);
          if (matches) {
            variables.push(...matches.map(m => m.replace(/[{}]/g, '')));
          }
        }

        // Map Meta status to our status
        let templateStatus: WATemplateStatus;
        switch (metaTemplate.status) {
          case 'APPROVED':
            templateStatus = WATemplateStatus.APPROVED;
            break;
          case 'PENDING':
            templateStatus = WATemplateStatus.PENDING;
            break;
          case 'REJECTED':
            templateStatus = WATemplateStatus.REJECTED;
            break;
          default:
            templateStatus = WATemplateStatus.PENDING;
        }

        // Map Meta category to our category
        let category: WATemplateCategory;
        switch (metaTemplate.category) {
          case 'MARKETING':
            category = WATemplateCategory.MARKETING;
            break;
          case 'UTILITY':
            category = WATemplateCategory.UTILITY;
            break;
          case 'AUTHENTICATION':
            category = WATemplateCategory.AUTHENTICATION;
            break;
          default:
            category = WATemplateCategory.UTILITY;
        }

        // Use template ID as bspTemplateId (unique identifier from Meta)
        const bspTemplateId = metaTemplate.id || `${metaTemplate.name}_${metaTemplate.language}`;

        // Check if template already exists (using composite unique key)
        const existing = await this.db.waTemplate.findUnique({
          where: {
            workspaceId_bspTemplateId: {
              workspaceId,
              bspTemplateId,
            },
          },
        });

        const templateData = {
          name: metaTemplate.name,
          language: metaTemplate.language,
          category,
          status: templateStatus,
          headerType: headerComponent?.format || null,
          headerContent: headerComponent?.text || null,
          bodyText: bodyComponent?.text || '',
          footerText: footerComponent?.text || null,
          buttons: buttonsComponent?.buttons ? (buttonsComponent.buttons as any) : null,
          variables: variables.length > 0 ? { variables } : null,
          qualityScore: metaTemplate.quality_score?.score || null,
          rejectionReason: metaTemplate.rejection_reason || null,
          lastSyncedAt: new Date(),
        };

        if (existing) {
          // Update existing template
          await this.db.waTemplate.update({
            where: { id: existing.id },
            data: templateData,
          });
          updated++;
        } else {
          // Create new template
          await this.db.waTemplate.create({
            data: {
              workspaceId,
              bspTemplateId,
              ...templateData,
            },
          });
          created++;
        }
      }

      this.logger.log(`Template sync completed: ${created} created, ${updated} updated`);
      return {
        synced: metaTemplates.length,
        created,
        updated,
      };
    } catch (error: any) {
      this.logger.error('Error syncing templates:', error.message);
      throw error;
    }
  }

  /**
   * Submit a new template to Meta for approval
   */
  async submitTemplate(workspaceId: string, templateData: {
    name: string;
    language: string;
    category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
    components: Array<{
      type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS';
      format?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
      text?: string;
      example?: {
        header_text?: string[];
        body_text?: string[][];
      };
      buttons?: Array<{
        type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
        text: string;
        url?: string;
        phone_number?: string;
      }>;
    }>;
  }): Promise<{ success: boolean; templateId?: string; error?: string }> {
    try {
      if (!this.accessToken || !this.businessAccountId) {
        throw new Error('Meta WhatsApp credentials not configured');
      }

      const payload = {
        name: templateData.name,
        language: templateData.language,
        category: templateData.category,
        components: templateData.components,
      };

      const response = await this.client.post(
        `/${this.businessAccountId}/message_templates`,
        payload,
      );

      if (response.data.id) {
        this.logger.log(`Template submitted successfully: ${response.data.id}`);
        
        // Sync templates to update database
        await this.syncTemplates(workspaceId, 'PENDING');
        
        return {
          success: true,
          templateId: response.data.id,
        };
      }

      return {
        success: false,
        error: 'No template ID returned from Meta',
      };
    } catch (error: any) {
      this.logger.error('Error submitting template to Meta:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message || 'Failed to submit template',
      };
    }
  }
}

