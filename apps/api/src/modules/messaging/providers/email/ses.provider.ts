import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { IEmailProvider, SendMessageOptions, SendMessageResult } from '../../interfaces/provider.interface';

@Injectable()
export class SESProvider implements IEmailProvider {
  private readonly logger = new Logger(SESProvider.name);
  private readonly client: SESClient;
  private readonly fromEmail: string;
  private readonly fromName?: string;
  private readonly region: string;

  constructor(private readonly configService: ConfigService) {
    this.region = this.configService.get<string>('AWS_REGION') || 'us-east-1';
    this.fromEmail = this.configService.get<string>('AWS_SES_FROM_EMAIL') || '';
    this.fromName = this.configService.get<string>('AWS_SES_FROM_NAME');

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
      const { to, from, subject, content } = options;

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

      const command = new SendEmailCommand({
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
        // Configuration set for tracking (optional)
        ConfigurationSetName: this.configService.get<string>('AWS_SES_CONFIG_SET'),
      });

      const response = await this.client.send(command);
      const messageId = response.MessageId;

      this.logger.log(`Email sent successfully to ${to}, MessageId: ${messageId}`);

      return {
        success: true,
        providerMessageId: messageId,
        metadata: {
          responseId: response.$metadata.requestId,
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

