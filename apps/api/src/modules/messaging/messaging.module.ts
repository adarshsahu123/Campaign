import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { DatabaseModule } from '@/common/database/database.module';
import { ContactsModule } from '@/modules/contacts/contacts.module';
import { AutomationModule } from '@/modules/automation/automation.module';

// Providers
import { SESProvider } from './providers/email/ses.provider';
import { SendGridProvider } from './providers/email/sendgrid.provider';
import { MSG91Provider } from './providers/sms/msg91.provider';
import { TwoFactorProvider } from './providers/sms/twofactor.provider';
import { MetaProvider } from './providers/whatsapp/meta.provider';
import { ProviderCredentialsModule } from '@/common/provider-credentials/provider-credentials.module';

// Services
import { MessageOrchestratorService } from './services/message-orchestrator.service';
import { ProviderFailoverService } from './services/provider-failover.service';

// Processors
import { EmailProcessor } from './processors/email.processor';
import { SMSProcessor } from './processors/sms.processor';
import { WhatsAppProcessor } from './processors/whatsapp.processor';

// Webhooks (Original)
import { WebhooksController } from './webhooks/webhooks.controller';
import { SESWebhookService } from './webhooks/ses-webhook.service';
import { SendGridWebhookService } from './webhooks/sendgrid-webhook.service';
import { MSG91WebhookService } from './webhooks/msg91-webhook.service';
import { MetaWebhookService } from './webhooks/meta-webhook.service';

// Webhooks (High-Volume - NEW)
import { WebhooksControllerV2 } from './webhooks/webhooks-v2.controller';
import { WebhookQueueService } from './webhooks/webhook-queue.service';
import { WebhookIdempotencyService } from './webhooks/webhook-idempotency.service';
import { WebhookProcessor } from './webhooks/webhook.processor';
import { WebhookBackupService } from './webhooks/webhook-backup.service';
import { WebhookRecoveryController } from './webhooks/webhook-recovery.controller';
import { WebhookValidationService } from './webhooks/webhook-validation.service';

@Module({
  imports: [
    DatabaseModule,
    ProviderCredentialsModule,
    forwardRef(() => ContactsModule), // Import for UnsubscribeService
    forwardRef(() => AutomationModule), // Import for automation triggers
    // Import BullMQ queues (registered in app.module, imported here for use)
    BullModule.registerQueue(
      { name: 'email' },
      { name: 'sms' },
      { name: 'whatsapp' },
      { name: 'webhooks' },
    ),
  ],
  controllers: [
    WebhooksController, // Main webhook handler (supports both sync and async)
    WebhooksControllerV2, // High-volume webhook handler (queue-first approach)
    WebhookRecoveryController, // Admin recovery endpoints at /webhooks/recovery/*
  ],
  providers: [
    // Providers
    SESProvider,
    SendGridProvider,
    MSG91Provider,
    TwoFactorProvider, // 2Factor SMS provider for failover
    MetaProvider, // Meta WhatsApp Business API
    // Services
    MessageOrchestratorService,
    ProviderFailoverService,
    // Processors
    EmailProcessor,
    SMSProcessor,
    WhatsAppProcessor,
    // Webhook services (original)
    SESWebhookService,
    SendGridWebhookService, // NEW: SendGrid webhooks
    MSG91WebhookService,
    MetaWebhookService, // Meta WhatsApp webhooks
    // Webhook services (high-volume)
    WebhookQueueService,
    WebhookIdempotencyService,
    WebhookProcessor,
    WebhookBackupService,
    WebhookValidationService,
  ],
  exports: [
    MessageOrchestratorService,
    SESProvider,
    SendGridProvider, // Export for ConversationsService
    MSG91Provider,
    TwoFactorProvider,
    MetaProvider,
    WebhookQueueService,
    WebhookBackupService,
  ],
})
export class MessagingModule {}

