/**
 * Provider Interface
 * Defines the contract for all messaging providers (Email, SMS, WhatsApp)
 */

export interface SendMessageOptions {
  to: string;
  from?: string;
  subject?: string;
  content: string | Record<string, any>;
  metadata?: Record<string, any>;
  variables?: Record<string, string>;
  attachments?: Array<{
    content: string; // Base64 encoded
    filename: string;
    type?: string;
    disposition?: string;
    contentId?: string;
  }>;
}

export interface SendMessageResult {
  success: boolean;
  providerMessageId?: string;
  error?: string;
  metadata?: Record<string, any>;
}

export interface IEmailProvider {
  send(options: SendMessageOptions): Promise<SendMessageResult>;
  sendBulk(options: SendMessageOptions[]): Promise<SendMessageResult[]>;
  validateEmail(email: string): boolean;
}

export interface ISMSProvider {
  send(options: SendMessageOptions & {
    dltTemplateId?: string;
    dltHeader?: string;
    variables?: Record<string, string>;
  }): Promise<SendMessageResult>;
  sendBulk(options: (SendMessageOptions & {
    dltTemplateId?: string;
    dltHeader?: string;
    variables?: Record<string, string>;
  })[]): Promise<SendMessageResult[]>;
  validatePhone(phone: string): boolean;
}

export interface IWhatsAppProvider {
  send(options: SendMessageOptions & {
    templateId?: string;
    templateName?: string;
    variables?: Record<string, string>;
    mediaUrl?: string;
  }): Promise<SendMessageResult>;
  sendBulk(options: (SendMessageOptions & {
    templateId?: string;
    templateName?: string;
    variables?: Record<string, string>;
    mediaUrl?: string;
  })[]): Promise<SendMessageResult[]>;
  validatePhone(phone: string): boolean;
}

