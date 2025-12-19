import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IEmailProvider, ISMSProvider, SendMessageOptions, SendMessageResult } from '../interfaces/provider.interface';
import { SESProvider } from '../providers/email/ses.provider';
import { SendGridProvider } from '../providers/email/sendgrid.provider';
import { MSG91Provider } from '../providers/sms/msg91.provider';
import { TwoFactorProvider } from '../providers/sms/twofactor.provider';
import { CircuitBreakerService } from '@/common/circuit-breaker/circuit-breaker.service';

/**
 * Provider Failover Service
 * 
 * Automatically falls back to backup providers when primary provider fails.
 * Tracks provider health and marks providers as unhealthy after consecutive failures.
 */
@Injectable()
export class ProviderFailoverService {
  private readonly logger = new Logger(ProviderFailoverService.name);
  
  // Provider health tracking (in-memory, resets on restart)
  private providerHealth: Map<string, {
    failures: number;
    lastFailureTime: Date | null;
    isHealthy: boolean;
  }> = new Map();

  // Configuration
  private readonly MAX_FAILURES = 5; // Mark as unhealthy after 5 failures
  private readonly HEALTH_CHECK_INTERVAL = 60000; // Try to recover after 1 minute
  private readonly PROVIDER_PRIORITY: Record<string, string[]> = {
    email: ['sendgrid', 'ses'], // Primary: SendGrid, Backup: SES
    sms: ['msg91', 'twofactor'], // Primary: MSG91, Backup: 2Factor
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly sesProvider: SESProvider,
    private readonly sendGridProvider: SendGridProvider,
    private readonly msg91Provider: MSG91Provider,
    private readonly twoFactorProvider: TwoFactorProvider,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {
    // Initialize health tracking for email providers
    this.providerHealth.set('sendgrid', { failures: 0, lastFailureTime: null, isHealthy: true });
    this.providerHealth.set('ses', { failures: 0, lastFailureTime: null, isHealthy: true });
    
    // Initialize health tracking for SMS providers
    this.providerHealth.set('msg91', { failures: 0, lastFailureTime: null, isHealthy: true });
    this.providerHealth.set('twofactor', { failures: 0, lastFailureTime: null, isHealthy: true });
  }

  /**
   * Send email with automatic failover
   */
  async sendEmailWithFailover(options: SendMessageOptions): Promise<SendMessageResult> {
    const providers = this.getEmailProviderPriority();
    const errors: string[] = [];

    for (const providerName of providers) {
      // Skip if provider is marked as unhealthy (unless it's been a while)
      if (!this.isProviderHealthy(providerName)) {
        this.logger.warn(`Skipping ${providerName} (marked as unhealthy)`);
        continue;
      }

      try {
        const provider = this.getEmailProvider(providerName);
        if (!provider) {
          this.logger.warn(`Provider ${providerName} not available, trying next...`);
          continue;
        }

        this.logger.log(`Attempting to send email via ${providerName}...`);
        
        // Use circuit breaker to prevent retry storms
        const result = await this.circuitBreaker.execute(
          `email-${providerName}`,
          () => provider.send(options),
        );

        if (result.success) {
          // Mark provider as healthy on success
          this.markProviderHealthy(providerName);
          this.logger.log(`✅ Email sent successfully via ${providerName}`);
          return {
            ...result,
            metadata: {
              ...result.metadata,
              providerUsed: providerName,
              failoverAttempted: errors.length > 0,
            },
          };
        } else {
          // Provider returned failure (not an exception)
          errors.push(`${providerName}: ${result.error}`);
          this.markProviderFailure(providerName);
          this.logger.warn(`❌ ${providerName} failed: ${result.error}`);
          continue;
        }
      } catch (error: any) {
        // Provider threw an exception
        errors.push(`${providerName}: ${error.message || 'Unknown error'}`);
        this.markProviderFailure(providerName);
        this.logger.error(`❌ ${providerName} threw error:`, error);
        continue;
      }
    }

    // All providers failed
    const errorMessage = `All email providers failed. Errors: ${errors.join('; ')}`;
    this.logger.error(errorMessage);
    return {
      success: false,
      error: errorMessage,
      metadata: {
        providersAttempted: providers,
        errors,
      },
    };
  }

  /**
   * Get email provider priority list
   */
  private getEmailProviderPriority(): string[] {
    // Check EMAIL_PROVIDER env var for primary provider
    const primaryProvider = this.configService.get<string>('EMAIL_PROVIDER') || 'sendgrid';
    const backupProviders = this.PROVIDER_PRIORITY.email.filter(p => p !== primaryProvider);
    
    // Return [primary, ...backups]
    return [primaryProvider, ...backupProviders];
  }

  /**
   * Get email provider instance
   */
  private getEmailProvider(name: string): IEmailProvider | null {
    switch (name) {
      case 'sendgrid':
        return this.sendGridProvider;
      case 'ses':
        return this.sesProvider;
      default:
        return null;
    }
  }

  /**
   * Check if provider is healthy
   */
  private isProviderHealthy(providerName: string): boolean {
    const health = this.providerHealth.get(providerName);
    if (!health) return true; // Unknown provider, assume healthy

    if (health.isHealthy) return true;

    // Check if enough time has passed to retry
    if (health.lastFailureTime) {
      const timeSinceFailure = Date.now() - health.lastFailureTime.getTime();
      if (timeSinceFailure > this.HEALTH_CHECK_INTERVAL) {
        // Reset and try again
        this.logger.log(`Attempting to recover ${providerName} after ${timeSinceFailure}ms`);
        health.failures = 0;
        health.isHealthy = true;
        health.lastFailureTime = null;
        return true;
      }
    }

    return false;
  }

  /**
   * Mark provider as healthy
   */
  private markProviderHealthy(providerName: string): void {
    const health = this.providerHealth.get(providerName);
    if (health) {
      health.failures = 0;
      health.isHealthy = true;
      health.lastFailureTime = null;
    }
  }

  /**
   * Mark provider failure
   */
  private markProviderFailure(providerName: string): void {
    const health = this.providerHealth.get(providerName) || {
      failures: 0,
      lastFailureTime: null,
      isHealthy: true,
    };

    health.failures++;
    health.lastFailureTime = new Date();

    if (health.failures >= this.MAX_FAILURES) {
      health.isHealthy = false;
      this.logger.warn(
        `⚠️ Provider ${providerName} marked as UNHEALTHY after ${health.failures} consecutive failures`,
      );
    }

    this.providerHealth.set(providerName, health);
  }

  /**
   * Get provider health status (for monitoring)
   */
  getProviderHealth(): Record<string, any> {
    const health: Record<string, any> = {};
    this.providerHealth.forEach((value, key) => {
      health[key] = {
        isHealthy: value.isHealthy,
        failures: value.failures,
        lastFailureTime: value.lastFailureTime,
      };
    });
    return health;
  }

  /**
   * Send SMS with automatic failover
   */
  async sendSMSWithFailover(options: SendMessageOptions & {
    dltTemplateId?: string;
    dltHeader?: string;
    variables?: Record<string, string>;
  }): Promise<SendMessageResult> {
    const providers = this.getSMSProviderPriority();
    const errors: string[] = [];

    for (const providerName of providers) {
      // Skip if provider is marked as unhealthy (unless it's been a while)
      if (!this.isProviderHealthy(providerName)) {
        this.logger.warn(`Skipping ${providerName} (marked as unhealthy)`);
        continue;
      }

      try {
        const provider = this.getSMSProvider(providerName);
        if (!provider) {
          this.logger.warn(`Provider ${providerName} not available, trying next...`);
          continue;
        }

        this.logger.log(`Attempting to send SMS via ${providerName}...`);
        
        // Use circuit breaker to prevent retry storms
        const result = await this.circuitBreaker.execute(
          `sms-${providerName}`,
          () => provider.send(options),
        );

        if (result.success) {
          // Mark provider as healthy on success
          this.markProviderHealthy(providerName);
          this.logger.log(`✅ SMS sent successfully via ${providerName}`);
          return {
            ...result,
            metadata: {
              ...result.metadata,
              providerUsed: providerName,
              failoverAttempted: errors.length > 0,
            },
          };
        } else {
          // Provider returned failure (not an exception)
          errors.push(`${providerName}: ${result.error}`);
          this.markProviderFailure(providerName);
          this.logger.warn(`❌ ${providerName} failed: ${result.error}`);
          continue;
        }
      } catch (error: any) {
        // Provider threw an exception
        errors.push(`${providerName}: ${error.message || 'Unknown error'}`);
        this.markProviderFailure(providerName);
        this.logger.error(`❌ ${providerName} threw error:`, error);
        continue;
      }
    }

    // All providers failed
    const errorMessage = `All SMS providers failed. Errors: ${errors.join('; ')}`;
    this.logger.error(errorMessage);
    return {
      success: false,
      error: errorMessage,
      metadata: {
        providersAttempted: providers,
        errors,
      },
    };
  }

  /**
   * Get SMS provider priority list
   */
  private getSMSProviderPriority(): string[] {
    // Check SMS_PROVIDER env var for primary provider
    const primaryProvider = this.configService.get<string>('SMS_PROVIDER') || 'msg91';
    const backupProviders = this.PROVIDER_PRIORITY.sms.filter(p => p !== primaryProvider);
    
    // Return [primary, ...backups]
    return [primaryProvider, ...backupProviders];
  }

  /**
   * Get SMS provider instance
   */
  private getSMSProvider(name: string): ISMSProvider | null {
    switch (name) {
      case 'msg91':
        return this.msg91Provider;
      case 'twofactor':
        return this.twoFactorProvider;
      default:
        return null;
    }
  }

  /**
   * Manually reset provider health (for admin use)
   */
  resetProviderHealth(providerName: string): void {
    this.providerHealth.set(providerName, {
      failures: 0,
      lastFailureTime: null,
      isHealthy: true,
    });
    this.logger.log(`Provider ${providerName} health reset`);
  }
}

