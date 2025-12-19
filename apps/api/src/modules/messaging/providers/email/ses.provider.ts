import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { IEmailProvider, SendMessageOptions, SendMessageResult } from '../../interfaces/provider.interface';
import { UnsubscribeService } from '../../../contacts/unsubscribe.service';

@Injectable()
export class SESProvider implements IEmailProvider {
  private readonly logger = new Logger(SESProvider.name);
  private readonly client: SESClient;
  private readonly fromEmail: string;
  private readonly fromName?: string;
  private readonly region: string;
  private readonly webUrl: string;

  constructor(
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => UnsubscribeService))
    private readonly unsubscribeService: UnsubscribeService,
  ) {
    this.region = this.configService.get<string>('AWS_REGION') || 'us-east-1';
    this.fromEmail = this.configService.get<string>('AWS_SES_FROM_EMAIL') || '';
    this.fromName = this.configService.get<string>('AWS_SES_FROM_NAME');
    // Use FRONTEND_URL (single source of truth for frontend URL)
    this.webUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';

    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY');

    if (!accessKeyId || !secretAccessKey) {
      this.logger.warn('AWS credentials not configured. SES provider will not work.');
    }

    this.client = new SESClient({
      region: this.region,
      credentials: accessKeyId && secretAccessKey ? {
        accessKeyId,
        secretAccessKey,
      } : undefined,
    });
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

      // Build email command with List-Unsubscribe headers
      const emailCommand: any = {
        Source: fromAddress,
        Destination: {
          ToAddresses: [to],
        },
        Message: {
          Subject: {
            Data: subject || 'No Subject',
            Charset: 'UTF-8',
          },
          Body: {
            Html: {
              Data: htmlBody,
              Charset: 'UTF-8',
            },
            ...(textBody && {
              Text: {
                Data: textBody,
                Charset: 'UTF-8',
              },
            }),
          },
        },
        ConfigurationSetName: this.configService.get<string>('AWS_SES_CONFIG_SET'),
      };

      // Add List-Unsubscribe headers (RFC 2369 & RFC 8058)
      if (unsubscribeUrl) {
        emailCommand.ReplyToAddresses = [];
        // Note: SES SendEmailCommand doesn't support custom headers directly
        // Headers need to be added via SES Configuration Set or SendRawEmail
        // For now, the unsubscribe link in footer is the primary mechanism
      }

      const command = new SendEmailCommand(emailCommand);
      // Add timeout wrapper for AWS SDK calls
      const response = await Promise.race([
        this.client.send(command),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('AWS SES API request timeout (10s)')), 10000),
        ),
      ]) as any;
      const messageId = response.MessageId;

      this.logger.log(`Email sent successfully to ${to}, MessageId: ${messageId}`);

      return {
        success: true,
        providerMessageId: messageId,
        metadata: {
          responseId: response.$metadata.requestId,
          unsubscribeUrl,
        },
      };
    } catch (error: any) {
      this.logger.error(`Failed to send email to ${options.to}:`, error);
      return {
        success: false,
        error: error.message || 'Unknown error',
        metadata: {
          code: error.code,
          statusCode: error.$metadata?.httpStatusCode,
        },
      };
    }
  }

  /**
   * Inject unsubscribe link into HTML email body
   */
  private injectUnsubscribeLink(html: string, unsubscribeUrl: string): string {
    const unsubscribeFooter = `
      <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 12px; color: #6b7280;">
        <p>If you no longer wish to receive these emails, you can <a href="${unsubscribeUrl}" style="color: #3b82f6; text-decoration: underline;">unsubscribe here</a>.</p>
      </div>
    `;

    // Try to inject before </body> tag
    if (html.includes('</body>')) {
      return html.replace('</body>', `${unsubscribeFooter}</body>`);
    }

    // Otherwise, append to end
    return `${html}${unsubscribeFooter}`;
  }

  /**
   * Inject unsubscribe link into plain text email
   */
  private injectUnsubscribeLinkText(text: string, unsubscribeUrl: string): string {
    return `${text}\n\n---\nUnsubscribe: ${unsubscribeUrl}`;
  }

  async sendBulk(options: SendMessageOptions[]): Promise<SendMessageResult[]> {
    // For bulk sending, we'll use individual sends for now
    // SES has SendBulkEmailCommand but it requires template-based sending
    // For now, we'll parallelize individual sends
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

  validateEmail(email: string): boolean {
    if (!email) return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}

