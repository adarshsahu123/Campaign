import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { IWhatsAppProvider, SendMessageOptions, SendMessageResult } from '../../interfaces/provider.interface';

interface GupshupSendOptions extends SendMessageOptions {
  templateId?: string;
  templateName?: string;
  variables?: Record<string, string>;
  mediaUrl?: string;
}

@Injectable()
export class GupshupProvider implements IWhatsAppProvider {
  private readonly logger = new Logger(GupshupProvider.name);
  private readonly client: AxiosInstance;
  private readonly apiKey: string;
  private readonly appName: string;
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('GUPSHUP_API_KEY') || '';
    this.appName = this.configService.get<string>('GUPSHUP_APP_NAME') || '';
    this.baseUrl = this.configService.get<string>('GUPSHUP_BASE_URL') || 'https://api.gupshup.io/sm/api/v1';

    if (!this.apiKey) {
      this.logger.warn('Gupshup API key not configured. WhatsApp provider will not work.');
    }

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'apikey': this.apiKey,
      },
    });
  }

  async send(options: GupshupSendOptions): Promise<SendMessageResult> {
    try {
      const { to, templateId, templateName, variables, mediaUrl } = options;

      if (!this.validatePhone(to)) {
        return {
          success: false,
          error: `Invalid phone number: ${to}`,
        };
      }

      // Clean phone number
      const cleanPhone = to.replace(/[\s+]/g, '');
      const phoneNumber = cleanPhone.startsWith('91') 
        ? cleanPhone 
        : `91${cleanPhone}`;

      // Gupshup requires template-based sending for WhatsApp
      if (!templateId && !templateName) {
        return {
          success: false,
          error: 'Template ID or Template Name is required for WhatsApp messages',
        };
      }

      // Prepare variables array for Gupshup format
      const params: string[] = [];
      if (variables) {
        // Gupshup expects variables in order
        const sortedVars = Object.entries(variables).sort(([a], [b]) => a.localeCompare(b));
        params.push(...sortedVars.map(([, value]) => value));
      }

      // Build form data
      const formData = new URLSearchParams();
      formData.append('source', this.appName);
      formData.append('destination', phoneNumber);
      formData.append('template', templateName || templateId || '');
      if (params.length > 0) {
        formData.append('params', params.join('|'));
      }
      if (mediaUrl) {
        formData.append('media', mediaUrl);
      }

      const response = await this.client.post('/msg', formData.toString());

      const responseData = response.data;

      if (responseData.status === 'success' || responseData.response?.status === 'submitted') {
        const messageId = responseData.id || responseData.response?.id;

        this.logger.log(`WhatsApp message sent successfully to ${phoneNumber}, MessageId: ${messageId}`);

        return {
          success: true,
          providerMessageId: messageId,
          metadata: {
            messageId,
            templateId: templateId || templateName,
          },
        };
      } else {
        throw new Error(responseData.message || responseData.response?.message || 'WhatsApp send failed');
      }
    } catch (error: any) {
      this.logger.error(`Failed to send WhatsApp message to ${options.to}:`, error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.message || error.message || 'Unknown error',
        metadata: {
          statusCode: error.response?.status,
          data: error.response?.data,
        },
      };
    }
  }

  async sendBulk(options: GupshupSendOptions[]): Promise<SendMessageResult[]> {
    // Gupshup supports bulk sending, but we'll send individually for tracking
    const results = await Promise.allSettled(
      options.map(opt => this.send(opt))
    );

    return results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      }
      return {
        success: false,
        error: result.reason?.message || 'Unknown error',
      };
    });
  }

  validatePhone(phone: string): boolean {
    if (!phone) return false;
    const cleaned = phone.replace(/\D/g, '');
    return cleaned.length >= 10 && cleaned.length <= 15;
  }
}

