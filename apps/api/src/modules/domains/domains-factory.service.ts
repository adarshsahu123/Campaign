import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DomainsService } from './domains.service'; // AWS SES
import { SendGridDomainsService } from './sendgrid-domains.service'; // SendGrid

export type EmailProvider = 'ses' | 'sendgrid';

@Injectable()
export class DomainsServiceFactory {
  constructor(
    private readonly domainsService: DomainsService, // AWS SES
    private readonly sendGridDomainsService: SendGridDomainsService, // SendGrid
    private readonly configService: ConfigService,
  ) {}

  /**
   * Get the active domains service based on EMAIL_PROVIDER config
   */
  getService(): DomainsService | SendGridDomainsService {
    const provider = this.configService.get<EmailProvider>('EMAIL_PROVIDER') || 'sendgrid';

    if (provider === 'sendgrid') {
      return this.sendGridDomainsService;
    }

    return this.domainsService; // Default to SES for backward compatibility
  }

  /**
   * Get current provider name
   */
  getCurrentProvider(): EmailProvider {
    return this.configService.get<EmailProvider>('EMAIL_PROVIDER') || 'sendgrid';
  }
}

