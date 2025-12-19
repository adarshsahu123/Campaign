import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { ISMSProvider, SendMessageOptions, SendMessageResult } from '../../interfaces/provider.interface';

interface TwoFactorSendOptions extends SendMessageOptions {
  dltTemplateId?: string;
  dltHeader?: string;
  variables?: Record<string, string>;
}

@Injectable()
export class TwoFactorProvider implements ISMSProvider {
  private readonly logger = new Logger(TwoFactorProvider.name);
  private readonly client: AxiosInstance;
  private readonly apiKey: string;
  private readonly senderId: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('TWOFACTOR_API_KEY') || '';
    this.senderId = this.configService.get<string>('TWOFACTOR_SENDER_ID') || 'VIZIQO';

    if (!this.apiKey) {
      this.logger.warn('2Factor API key not configured. SMS provider will not work.');
    }

    this.client = axios.create({
      baseURL: 'https://2factor.in/API/V1',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 10000, // 10 seconds timeout
    });
  }

  async send(options: TwoFactorSendOptions): Promise<SendMessageResult> {
    try {
      const { to, content, variables } = options;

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

      // 2Factor API uses form data
      const formData = new URLSearchParams();
      formData.append('apikey', this.apiKey);
      formData.append('to', phoneNumber);
      formData.append('from', this.senderId);
      formData.append('msg', message);

      const response = await this.client.post('/ADDON_SERVICES/SEND/TSMS', formData.toString(), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      const responseData = response.data;

      // 2Factor returns Status: "Success" or "Error"
      if (responseData.Status === 'Success' || responseData.Details) {
        const requestId = responseData.Details || responseData.RequestID || `2f_${Date.now()}`;

        this.logger.log(`SMS sent successfully to ${phoneNumber} via 2Factor, RequestId: ${requestId}`);

        return {
          success: true,
          providerMessageId: requestId,
          metadata: {
            requestId,
            provider: 'twofactor',
          },
        };
      } else {
        throw new Error(responseData.Details || responseData.Message || 'SMS send failed');
      }
    } catch (error: any) {
      this.logger.error(`Failed to send SMS to ${options.to} via 2Factor:`, error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.Details || error.response?.data?.Message || error.message || 'Unknown error',
        metadata: {
          statusCode: error.response?.status,
          data: error.response?.data,
          provider: 'twofactor',
        },
      };
    }
  }

  async sendBulk(options: TwoFactorSendOptions[]): Promise<SendMessageResult[]> {
    // 2Factor supports bulk sending, but we'll send individually for better tracking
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
        metadata: {
          provider: 'twofactor',
        },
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

