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

      // ⚠️ SECURITY WARNING: Full signature verification not yet implemented
      // TODO: Implement full signature verification before production deployment
      // This requires:
      // 1. Downloading certificate from SigningCertURL
      // 2. Validating certificate chain
      // 3. Verifying signature using the certificate
      // 4. Checking SignatureVersion matches expected version
      // Recommended: Use 'sns-validator' npm package for production
      // 
      // For now, basic structure validation only - NOT SECURE FOR PRODUCTION
      if (process.env.NODE_ENV === 'production' && !process.env.ALLOW_UNVERIFIED_WEBHOOKS) {
        this.logger.error('SNS signature validation not implemented - rejecting in production');
        return false;
      }
      
      return true; // Accept in development only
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
   * Validate Meta webhook
   */
  validateMeta(payload: any, headers: Record<string, string>): boolean {
    try {
      // Meta webhook validation is done via signature verification
      // For now, basic payload structure validation
      if (payload.object !== 'whatsapp_business_account') {
        this.logger.warn('Invalid Meta payload: wrong object type');
        return false;
      }

      if (!payload.entry || !Array.isArray(payload.entry)) {
        this.logger.warn('Invalid Meta payload: missing entry array');
        return false;
      }

      return true;
    } catch (error: any) {
      this.logger.error('Meta validation failed:', error);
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
      
      case 'meta':
        // Meta uses message ID from statuses or messages array
        const statusId = payload?.entry?.[0]?.changes?.[0]?.value?.statuses?.[0]?.id;
        const messageId = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.id;
        return statusId || messageId || this.generateFallbackId();
      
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

