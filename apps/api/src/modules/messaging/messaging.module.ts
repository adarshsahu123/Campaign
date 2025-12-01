import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { DatabaseModule } from '@/common/database/database.module';

// Providers
import { SESProvider } from './providers/email/ses.provider';
import { MSG91Provider } from './providers/sms/msg91.provider';
import { GupshupProvider } from './providers/whatsapp/gupshup.provider';

// Services
import { MessageOrchestratorService } from './services/message-orchestrator.service';

// Processors
import { EmailProcessor } from './processors/email.processor';
import { SMSProcessor } from './processors/sms.processor';
import { WhatsAppProcessor } from './processors/whatsapp.processor';

// Webhooks
import { WebhooksController } from './webhooks/webhooks.controller';
import { SESWebhookService } from './webhooks/ses-webhook.service';
import { MSG91WebhookService } from './webhooks/msg91-webhook.service';
import { GupshupWebhookService } from './webhooks/gupshup-webhook.service';

@Module({
  imports: [
    DatabaseModule,
    // BullMQ queues
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST') || 'localhost',
          port: configService.get<number>('REDIS_PORT') || 6379,
          password: configService.get<string>('REDIS_PASSWORD'),
          db: configService.get<number>('REDIS_DB') || 0,
        },
      }),
      inject: [ConfigService],
    }),
    // Register queues
    BullModule.registerQueue(
      { name: 'email' },
      { name: 'sms' },
      { name: 'whatsapp' },
    ),
  ],
  controllers: [WebhooksController],
  providers: [
    // Providers
    SESProvider,
    MSG91Provider,
    GupshupProvider,
    // Services
    MessageOrchestratorService,
    // Processors
    EmailProcessor,
    SMSProcessor,
    WhatsAppProcessor,
    // Webhook services
    SESWebhookService,
    MSG91WebhookService,
    GupshupWebhookService,
  ],
  exports: [
    MessageOrchestratorService,
    SESProvider,
    MSG91Provider,
    GupshupProvider,
  ],
})
export class MessagingModule {}

