import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';

/**
 * Webhook signature validation for security
 * Validates webhooks BEFORE queuing to prevent malicious requests
 */
@Injectable()
export class WebhookValidationService {
  private readonly logger = new Logger(WebhookValidationService.name);

  /**
   * Validate AWS SNS signature
   * @see https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html
   */
  async validateSNSSignature(payload: any, headers: Record<string, string>): Promise<boolean> {
    try {
      // For production, use sns-validator library:
      // import { MessageValidator } from 'sns-validator';
      // const validator = new MessageValidator();
      // await validator.validate(payload);
      
      // For now, basic validation
      const messageType = headers['x-amz-sns-message-type'];
      
      if (!messageType) {
        this.logger.warn('Missing x-amz-sns-message-type header');
        return false;
      }

      if (!payload.Type || !payload.TopicArn) {
        this.logger.warn('Invalid SNS payload structure');
        return false;
      }

      // TODO: Implement full signature verification
      // This requires validating the SignatureVersion, Signature, and SigningCertURL
      
      return true; // For now, accept all (implement validation before production)
    } catch (error: any) {
      this.logger.error('SNS signature validation failed:', error);
      return false;
    }
  }

  /**
   * Validate MSG91 webhook
   * MSG91 can be validated via API key or IP whitelist
   */
  validateMSG91(payload: any, headers: Record<string, string>): boolean {
    try {
      // Option 1: API key in custom header (if MSG91 supports)
      const authKey = headers['x-msg91-key'] || headers['authorization'];
      const expectedKey = process.env.MSG91_WEBHOOK_KEY || process.env.MSG91_AUTH_KEY;
      
      if (authKey && expectedKey && authKey === expectedKey) {
        return true;
      }

      // Option 2: Validate payload structure
      if (!payload.request_id && !payload.requestId) {
        this.logger.warn('Invalid MSG91 payload: missing request_id');
        return false;
      }

      // Option 3: IP whitelist (implement based on MSG91's webhook IPs)
      // const clientIP = headers['x-forwarded-for'] || headers['x-real-ip'];
      // if (!this.isWhitelistedIP(clientIP, MSG91_IPS)) return false;

      return true; // Accept for now
    } catch (error: any) {
      this.logger.error('MSG91 validation failed:', error);
      return false;
    }
  }

  /**
   * Validate Gupshup webhook
   */
  validateGupshup(payload: any, headers: Record<string, string>): boolean {
    try {
      // Gupshup validates via API key
      const apiKey = headers['x-api-key'] || headers['apikey'];
      const expectedKey = process.env.GUPSHUP_WEBHOOK_KEY || process.env.GUPSHUP_API_KEY;
      
      if (apiKey && expectedKey && apiKey === expectedKey) {
        return true;
      }

      // Validate payload structure
      if (!payload.messageId && !payload.externalId) {
        this.logger.warn('Invalid Gupshup payload: missing messageId');
        return false;
      }

      return true; // Accept for now
    } catch (error: any) {
      this.logger.error('Gupshup validation failed:', error);
      return false;
    }
  }

  /**
   * Extract event ID from webhook payload (for idempotency)
   */
  extractEventId(provider: string, payload: any): string {
    switch (provider) {
      case 'ses': {
        const message = typeof payload.Message === 'string' 
          ? JSON.parse(payload.Message) 
          : payload.Message;
        return message?.mail?.messageId || payload.MessageId || this.generateFallbackId();
      }
      
      case 'msg91':
        return payload?.request_id || payload?.requestId || this.generateFallbackId();
      
      case 'gupshup':
        return payload?.messageId || payload?.externalId || this.generateFallbackId();
      
      default:
        return this.generateFallbackId();
    }
  }

  /**
   * Generate fallback event ID if provider doesn't send one
   */
  private generateFallbackId(): string {
    return `fallback-${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  }

  /**
   * Calculate payload size
   */
  getPayloadSize(payload: any): number {
    return JSON.stringify(payload).length;
  }

  /**
   * Check if payload is too large (> 1MB)
   */
  isPayloadTooLarge(payload: any, maxSizeBytes = 1048576): boolean {
    const size = this.getPayloadSize(payload);
    if (size > maxSizeBytes) {
      this.logger.warn(`Payload too large: ${size} bytes (max: ${maxSizeBytes})`);
      return true;
    }
    return false;
  }
}

