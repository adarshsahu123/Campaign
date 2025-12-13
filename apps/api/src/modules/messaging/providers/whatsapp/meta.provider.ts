import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { IWhatsAppProvider, SendMessageOptions, SendMessageResult } from '../../interfaces/provider.interface';

interface MetaSendOptions extends SendMessageOptions {
  templateId?: string;
  templateName?: string;
  variables?: Record<string, string>;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'document' | 'audio';
}

interface MetaMessageResponse {
  messaging_product: string;
  contacts: Array<{
    input: string;
    wa_id: string;
  }>;
  messages: Array<{
    id: string;
  }>;
}

@Injectable()
export class MetaProvider implements IWhatsAppProvider {
  private readonly logger = new Logger(MetaProvider.name);
  private readonly client: AxiosInstance;
  private readonly accessToken: string;
  private readonly phoneNumberId: string;
  private readonly businessAccountId: string;
  private readonly apiVersion: string;
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.accessToken = this.configService.get<string>('META_WHATSAPP_ACCESS_TOKEN') || '';
    this.phoneNumberId = this.configService.get<string>('META_WHATSAPP_PHONE_NUMBER_ID') || '';
    this.businessAccountId = this.configService.get<string>('META_WHATSAPP_BUSINESS_ACCOUNT_ID') || '';
    this.apiVersion = this.configService.get<string>('META_API_VERSION') || 'v21.0';
    this.baseUrl = `https://graph.facebook.com/${this.apiVersion}`;

    if (!this.accessToken || !this.phoneNumberId) {
      this.logger.warn('Meta WhatsApp credentials not configured. WhatsApp provider will not work.');
    }

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`,
      },
    });
  }

  async send(options: MetaSendOptions): Promise<SendMessageResult> {
    try {
      const { to, templateId, templateName, variables, mediaUrl, mediaType, content, metadata } = options;
      // Extract text from content if it's a string
      const text = typeof content === 'string' ? content : '';

      if (!this.validatePhone(to)) {
        return {
          success: false,
          error: `Invalid phone number: ${to}`,
        };
      }

      // Clean and format phone number (Meta requires international format without +)
      const cleanPhone = to.replace(/[\s+]/g, '');
      const phoneNumber = cleanPhone.startsWith('91') 
        ? cleanPhone 
        : `91${cleanPhone}`;

      // Check if we're in the 24-hour window (can send session messages)
      // For now, we'll use template messages. Session messages require prior conversation.
      if (templateId || templateName) {
        // Extract language from metadata if provided
        const language = (metadata as any)?.templateLanguage || 'en_US';
        
        // Meta API requires template NAME (e.g., "hello_world"), not the bspTemplateId
        // templateId is actually bspTemplateId and cannot be used as template name
        if (!templateName) {
          return {
            success: false,
            error: 'Template name is required. templateId (bspTemplateId) cannot be used as template name. Please provide templateName.',
          };
        }
        
        return await this.sendTemplateMessage(
          phoneNumber, 
          templateName, 
          variables || {},
          language
        );
      }

      // If text is provided and no template, try to send as session message
      // Note: This only works if there's an active conversation (24-hour window)
      if (text) {
        return await this.sendSessionMessage(phoneNumber, text, mediaUrl, mediaType);
      }

      return {
        success: false,
        error: 'Either templateId/templateName or text content is required',
      };
    } catch (error: any) {
      this.logger.error('Meta WhatsApp send error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data?.error?.message || error.message || 'Failed to send WhatsApp message',
      };
    }
  }

  /**
   * Send template message (can be sent anytime)
   */
  private async sendTemplateMessage(
    to: string,
    templateName: string,
    variables: Record<string, string>,
    language?: string,
  ): Promise<SendMessageResult> {
    try {
      // Meta template format requires components array
      const components: any[] = [];

      // Add text parameters if variables exist
      // Meta requires parameters in order ({{1}}, {{2}}, etc.)
      if (Object.keys(variables).length > 0) {
        // Sort variables by numeric key to ensure correct order
        const sortedEntries = Object.entries(variables)
          .map(([key, value]) => [parseInt(key) || 0, value] as [number, string])
          .sort(([a], [b]) => a - b)
          .map(([, value]) => ({
            type: 'text',
            text: String(value),
          }));

        if (sortedEntries.length > 0) {
          components.push({
            type: 'body',
            parameters: sortedEntries,
          });
        }
      }

      const payload: any = {
        messaging_product: 'whatsapp',
        to: to,
        type: 'template',
        template: {
          name: templateName,
          language: {
            code: language || 'en_US', // Default to en_US, but use template's language if provided
          },
        },
      };

      if (components.length > 0) {
        payload.template.components = components;
      }

      this.logger.log(`Sending WhatsApp template message: ${templateName} to ${to} with ${Object.keys(variables).length} variables`);
      this.logger.debug(`Template payload: ${JSON.stringify(payload, null, 2)}`);

      const response = await this.client.post<MetaMessageResponse>(
        `/${this.phoneNumberId}/messages`,
        payload,
      );

      if (response.data.messages && response.data.messages.length > 0) {
        this.logger.log(`WhatsApp message sent successfully. Provider ID: ${response.data.messages[0].id}`);
        return {
          success: true,
          providerMessageId: response.data.messages[0].id,
        };
      }

      this.logger.warn('No message ID returned from Meta API', response.data);
      return {
        success: false,
        error: 'No message ID returned from Meta API',
      };
    } catch (error: any) {
      const errorDetails = error.response?.data || error.message;
      this.logger.error('Meta template message error:', {
        error: errorDetails,
        templateName,
        to,
        variables,
        payload: error.config?.data,
      });
      
      // Extract detailed error message
      let errorMessage = 'Failed to send template message';
      if (error.response?.data?.error) {
        const metaError = error.response.data.error;
        errorMessage = `${metaError.message || errorMessage} (Code: ${metaError.code || 'unknown'})`;
        
        // Log specific error types
        if (metaError.code === 131047) {
          errorMessage = 'Cannot send message. 24-hour messaging window has expired. Use a template message instead.';
        } else if (metaError.code === 131026) {
          errorMessage = 'Template not found or not approved. Please check template status.';
        } else if (metaError.code === 131051) {
          errorMessage = 'Invalid parameter format. Please check template variables.';
        }
      }
      
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Send session message (only works within 24-hour window)
   * Public method for OTP and other session messages
   */
  public async sendSessionMessage(
    to: string,
    text: string,
    mediaUrl?: string,
    mediaType?: 'image' | 'video' | 'document' | 'audio',
  ): Promise<SendMessageResult> {
    try {
      const cleanPhone = to.replace(/[\s+]/g, '');
      const phoneNumber = cleanPhone.startsWith('91') 
        ? cleanPhone 
        : `91${cleanPhone}`;

      let payload: any;

      if (mediaUrl && mediaType) {
        // Send media message
        payload = {
          messaging_product: 'whatsapp',
          to: phoneNumber,
          type: mediaType,
          [mediaType]: {
            link: mediaUrl,
          },
        };

        // Add caption if text is provided
        if (text && (mediaType === 'image' || mediaType === 'video' || mediaType === 'document')) {
          payload[mediaType].caption = text;
        }
      } else {
        // Send text message
        payload = {
          messaging_product: 'whatsapp',
          to: phoneNumber,
          type: 'text',
          text: {
            body: text,
          },
        };
      }

      const response = await this.client.post<MetaMessageResponse>(
        `/${this.phoneNumberId}/messages`,
        payload,
      );

      if (response.data.messages && response.data.messages.length > 0) {
        return {
          success: true,
          providerMessageId: response.data.messages[0].id,
        };
      }

      return {
        success: false,
        error: 'No message ID returned from Meta API',
      };
    } catch (error: any) {
      this.logger.error('Meta session message error:', error.response?.data || error.message);
      
      // Check if error is due to 24-hour window restriction
      const errorCode = error.response?.data?.error?.code;
      if (errorCode === 131047) {
        return {
          success: false,
          error: 'Cannot send session message. 24-hour messaging window has expired. Use a template message instead.',
        };
      }

      return {
        success: false,
        error: error.response?.data?.error?.message || error.message || 'Failed to send session message',
      };
    }
  }

  validatePhone(phone: string): boolean {
    // Meta WhatsApp requires international format
    // Remove all non-digits
    const digits = phone.replace(/\D/g, '');
    // Should be 10-15 digits (international format)
    return digits.length >= 10 && digits.length <= 15;
  }

  /**
   * Get phone number info from Meta API
   */
  async getPhoneNumberInfo(): Promise<any> {
    try {
      const response = await this.client.get(`/${this.phoneNumberId}`);
      return response.data;
    } catch (error: any) {
      this.logger.error('Failed to get phone number info:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Send bulk messages
   */
  async sendBulk(options: MetaSendOptions[]): Promise<SendMessageResult[]> {
    // Meta doesn't have a native bulk API, so we'll send individually
    // but in parallel for better performance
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

  /**
   * Verify webhook (for Meta webhook verification)
   */
  verifyWebhook(mode: string, token: string, challenge: string): string | null {
    const verifyToken = this.configService.get<string>('META_WHATSAPP_VERIFY_TOKEN');
    
    if (mode === 'subscribe' && token === verifyToken) {
      return challenge;
    }
    
    return null;
  }
}

