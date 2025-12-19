import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { ISMSProvider, SendMessageOptions, SendMessageResult } from '../../interfaces/provider.interface';

interface MSG91SendOptions extends SendMessageOptions {
  dltTemplateId?: string;
  dltHeader?: string;
  variables?: Record<string, string>;
}

@Injectable()
export class MSG91Provider implements ISMSProvider {
  private readonly logger = new Logger(MSG91Provider.name);
  private readonly client: AxiosInstance;
  private readonly authKey: string;
  private readonly senderId: string;
  private readonly route: string;

  constructor(private readonly configService: ConfigService) {
    this.authKey = this.configService.get<string>('MSG91_AUTH_KEY') || '';
    this.senderId = this.configService.get<string>('MSG91_SENDER_ID') || '';
    this.route = this.configService.get<string>('MSG91_ROUTE') || '4'; // 4 = Transactional, 1 = Promotional

    if (!this.authKey) {
      this.logger.warn('MSG91 auth key not configured. SMS provider will not work.');
    }

    this.client = axios.create({
      baseURL: 'https://control.msg91.com/api/v5',
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 10000, // 10 seconds timeout
    });
  }

  async send(options: MSG91SendOptions): Promise<SendMessageResult> {
    try {
      const { to, content, dltTemplateId, dltHeader, variables } = options;

      if (!this.validatePhone(to)) {
        return {
          success: false,
          error: `Invalid phone number: ${to}`,
        };
      }

      // Clean phone number (remove + and spaces)
      const cleanPhone = to.replace(/[\s+]/g, '');
      
      // For India, ensure phone starts with 91
      const phoneNumber = cleanPhone.startsWith('91') 
        ? cleanPhone 
        : `91${cleanPhone}`;

      // Prepare message content
      let message = typeof content === 'string' ? content : content.body || '';

      // Replace variables in message if provided
      if (variables) {
        Object.entries(variables).forEach(([key, value]) => {
          message = message.replace(new RegExp(`{{${key}}}`, 'g'), value);
          message = message.replace(new RegExp(`{${key}}`, 'g'), value);
        });
      }

      // MSG91 API payload
      const payload: any = {
        flow_id: dltTemplateId || this.configService.get<string>('MSG91_DEFAULT_TEMPLATE_ID'),
        sender: dltHeader || this.senderId,
        mobiles: phoneNumber,
        ...(variables && { variables: JSON.stringify(variables) }),
      };

      // If using template with variables, use different endpoint
      if (dltTemplateId && variables) {
        payload.variables = JSON.stringify(variables);
      } else {
        // For non-template messages (if allowed)
        payload.message = message;
      }

      const response = await this.client.post('/flow', payload, {
        headers: {
          'authkey': this.authKey,
        },
      });

      const responseData = response.data;

      if (responseData.type === 'success' || responseData.message === 'SMS sent successfully') {
        const requestId = responseData.request_id || responseData.id;

        this.logger.log(`SMS sent successfully to ${phoneNumber}, RequestId: ${requestId}`);

        return {
          success: true,
          providerMessageId: requestId,
          metadata: {
            requestId,
            dltTemplateId,
            dltHeader,
          },
        };
      } else {
        throw new Error(responseData.message || 'SMS send failed');
      }
    } catch (error: any) {
      this.logger.error(`Failed to send SMS to ${options.to}:`, error.response?.data || error.message);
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

  async sendBulk(options: MSG91SendOptions[]): Promise<SendMessageResult[]> {
    // MSG91 supports bulk sending via flow API
    // For now, we'll send individually to track each result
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
    // Remove all non-digit characters
    const cleaned = phone.replace(/\D/g, '');
    // Should be 10-15 digits (allowing country codes)
    return cleaned.length >= 10 && cleaned.length <= 15;
  }
}

