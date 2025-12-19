import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as sendgridMail from '@sendgrid/mail';
import { IEmailProvider, SendMessageOptions, SendMessageResult } from '../../interfaces/provider.interface';
import { UnsubscribeService } from '../../../contacts/unsubscribe.service';

@Injectable()
export class SendGridProvider implements IEmailProvider {
  private readonly logger = new Logger(SendGridProvider.name);
  private readonly fromEmail: string;
  private readonly fromName?: string;
  private readonly replyToEmail?: string;
  private readonly webUrl: string;

  constructor(
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => UnsubscribeService))
    private readonly unsubscribeService: UnsubscribeService,
  ) {
    this.fromEmail = this.configService.get<string>('SENDGRID_FROM_EMAIL') || 
                     this.configService.get<string>('AWS_SES_FROM_EMAIL') || '';
    this.fromName = this.configService.get<string>('SENDGRID_FROM_NAME') || 
                    this.configService.get<string>('AWS_SES_FROM_NAME');
    this.replyToEmail = this.configService.get<string>('SENDGRID_REPLY_TO_EMAIL') || 
                       this.configService.get<string>('SENDGRID_INBOUND_PARSE_EMAIL');
    // Use FRONTEND_URL (single source of truth for frontend URL)
    this.webUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';

    const apiKey = this.configService.get<string>('SENDGRID_API_KEY');

    if (!apiKey) {
      this.logger.warn('SendGrid API key not configured. SendGrid provider will not work.');
    } else {
      sendgridMail.setApiKey(apiKey);
      this.logger.log('SendGrid provider initialized successfully');
    }
  }

  async send(options: SendMessageOptions): Promise<SendMessageResult> {
    try {
      const { to, from, subject, content, metadata } = options;

      if (!this.validateEmail(to)) {
        return {
          success: false,
          error: `Invalid email address: ${to}`,
        };
      }

      const fromEmail = from || this.fromEmail;
      const fromAddress = this.fromName 
        ? `${this.fromName} <${fromEmail}>`
        : fromEmail;

      // Handle content - can be string (HTML) or object with html/text
      let htmlBody: string;
      let textBody: string | undefined;

      if (typeof content === 'string') {
        htmlBody = content;
      } else {
        htmlBody = content.html || content.body || '';
        textBody = content.text;
      }

      // Generate unsubscribe link if contactId is provided
      let unsubscribeUrl: string | null = null;
      const contactId = metadata?.contactId;

      if (contactId) {
        try {
          const token = await this.unsubscribeService.generateUnsubscribeToken(contactId);
          unsubscribeUrl = `${this.webUrl}/unsubscribe?token=${token}`;

          // Inject unsubscribe link in email footer
          htmlBody = this.injectUnsubscribeLink(htmlBody, unsubscribeUrl);
          
          if (textBody) {
            textBody = this.injectUnsubscribeLinkText(textBody, unsubscribeUrl);
          }
        } catch (error) {
          this.logger.warn(`Failed to generate unsubscribe token for contact ${contactId}:`, error);
        }
      }

      // Build SendGrid message
      const message: any = {
        to,
        from: fromAddress,
        subject: subject || 'No Subject',
        html: htmlBody,
        ...(textBody && { text: textBody }),
        // Add Reply-To header for inbound email handling
        ...(this.replyToEmail && { replyTo: this.replyToEmail }),
        // Attachments (if provided)
        ...(options.attachments && { attachments: options.attachments }),
        trackingSettings: {
          clickTracking: {
            enable: true,
            enableText: false,
          },
          openTracking: {
            enable: true,
          },
          subscriptionTracking: {
            enable: false, // We handle unsubscribe ourselves
          },
        },
      };

      // Initialize headers object
      message.headers = {};
      
      // Add List-Unsubscribe headers (RFC 2369 & RFC 8058)
      if (unsubscribeUrl) {
        message.headers['List-Unsubscribe'] = `<${unsubscribeUrl}>`;
        message.headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
      }
      
      // Add In-Reply-To and References headers for email replies
      if (metadata?.inReplyTo) {
        message.headers['In-Reply-To'] = metadata.inReplyTo;
        message.headers['References'] = metadata.references || metadata.inReplyTo;
      }

      // Add custom args for tracking (will be included in webhooks)
      if (metadata) {
        message.customArgs = {
          messageId: metadata.messageId || '',
          campaignId: metadata.campaignId || '',
          workspaceId: metadata.workspaceId || '',
          contactId: contactId || '',
        };
      }

      // Send email via SendGrid with timeout
      // Wrap in Promise.race to enforce timeout
      const sendPromise = sendgridMail.send(message);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('SendGrid API request timeout (10s)')), 10000),
      );
      
      const response = await Promise.race([sendPromise, timeoutPromise]) as any;

      // SendGrid returns array of responses (one per recipient)
      const [firstResponse] = response;
      const messageId = firstResponse.headers['x-message-id'] as string;

      this.logger.log(`Email sent successfully to ${to}, MessageId: ${messageId}`);

      return {
        success: true,
        providerMessageId: messageId,
        metadata: {
          statusCode: firstResponse.statusCode,
          unsubscribeUrl,
        },
      };
    } catch (error: any) {
      this.logger.error(`Failed to send email to ${options.to}:`, error);

      // SendGrid errors have specific structure
      let errorMessage = error.message || 'Unknown error';
      let errorCode = error.code;

      if (error.response?.body?.errors) {
        errorMessage = error.response.body.errors.map((e: any) => e.message).join(', ');
      }

      return {
        success: false,
        error: errorMessage,
        metadata: {
          code: errorCode,
          statusCode: error.code || error.statusCode,
        },
      };
    }
  }

  /**
   * Validate email address format
   */
  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Inject unsubscribe link into HTML email
   */
  private injectUnsubscribeLink(html: string, unsubscribeUrl: string): string {
    const unsubscribeHtml = `
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 12px; color: #6b7280;">
        <p>
          Don't want to receive these emails? 
          <a href="${unsubscribeUrl}" style="color: #3b82f6; text-decoration: underline;">Unsubscribe</a>
        </p>
      </div>
    `;

    // Try to insert before closing body tag
    if (html.includes('</body>')) {
      return html.replace('</body>', `${unsubscribeHtml}</body>`);
    }

    // Otherwise append to end
    return html + unsubscribeHtml;
  }

  /**
   * Inject unsubscribe link into plain text email
   */
  private injectUnsubscribeLinkText(text: string, unsubscribeUrl: string): string {
    return `${text}\n\n---\nDon't want to receive these emails?\nUnsubscribe: ${unsubscribeUrl}`;
  }

  /**
   * Send bulk emails (required by IEmailProvider interface)
   * SendGrid supports batch sending, but for now we'll send individually
   */
  async sendBulk(options: SendMessageOptions[]): Promise<SendMessageResult[]> {
    const results: SendMessageResult[] = [];

    for (const option of options) {
      const result = await this.send(option);
      results.push(result);
    }

    return results;
  }
}

