import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { BullModule } from '@nestjs/bullmq';
import { TerminusModule } from '@nestjs/terminus';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { SegmentsModule } from './modules/segments/segments.module';
import { CampaignsModule } from './modules/campaigns/campaigns.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { TemplatesModule } from './modules/templates/templates.module';
import { AutomationModule } from './modules/automation/automation.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { BillingModule } from './modules/billing/billing.module';
import { AdminModule } from './modules/admin/admin.module';
import { DomainsModule } from './modules/domains/domains.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { WATemplatesModule } from './modules/wa-templates/wa-templates.module';
import { WorkspacesModule } from './modules/workspaces/workspaces.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { FormsModule } from './modules/forms/forms.module';
import { StorageModule } from './common/storage/storage.module';
import { DatabaseModule } from './common/database/database.module';
import { LoggerModule } from './common/logger/logger.module';
import { WebSocketModule } from './common/websocket/websocket.module';
import { UserThrottlerGuard } from './common/guards/user-throttler.guard';
import { HttpLoggerMiddleware } from './common/middleware/http-logger.middleware';
import { HealthController } from './health.controller';
import { AuthDebugController } from './modules/auth/auth-debug.controller';
import { CircuitBreakerModule } from './common/circuit-breaker/circuit-breaker.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      // IMPORTANT:
      // When running via turbo from repo root, cwd is often the monorepo root.
      // Include apps/api env files explicitly so API always loads its own config.
      // 
      // Note: In Docker, variables come from process.env (loaded by Docker Compose from .env.production)
      // process.env takes precedence over file values, so this is safe for both Docker and local dev
      envFilePath: [
        'apps/api/.env.local',
        'apps/api/.env.production',
        'apps/api/.env',
        '.env.production',  // Root level for Docker Compose (single source of truth)
        '.env.local',
        '.env',
      ],
    }),

    // BullMQ (message queues)
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
          password: configService.get('REDIS_PASSWORD'),
          db: configService.get('REDIS_DB', 0),
          maxRetriesPerRequest: 3, // Retry 3 times, then fail
          retryStrategy: (times: number) => {
            if (times > 3) {
              return null; // Stop retrying after 3 attempts
            }
            // Exponential backoff: 200ms, 400ms, 800ms
            return Math.min(times * 200, 2000);
          },
        },
        defaultJobOptions: {
          removeOnComplete: {
            age: 86400, // Keep completed jobs for 24 hours
            count: 1000, // Keep last 1000 jobs
          },
          removeOnFail: false, // Keep failed jobs for debugging
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
        },
      }),
    }),

    // Register queues
    BullModule.registerQueue(
      { name: 'email' },
      { name: 'sms' },
      { name: 'whatsapp' },
      { name: 'webhooks' },
      { name: 'automation' },
    ),

    // Health checks
    TerminusModule,

    // Rate limiting
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 10,
      },
      {
        name: 'medium',
        ttl: 10000,
        limit: 50,
      },
      {
        name: 'long',
        ttl: 60000,
        limit: 100,
      },
    ]),

    // Database
    DatabaseModule,

    // Logging (Global)
    LoggerModule,

    // WebSocket (Global)
    WebSocketModule,

    // Circuit Breaker (Global)
    CircuitBreakerModule,

    // Feature modules
    AuthModule,
    UsersModule,
    TenantsModule,
    ContactsModule,
    SegmentsModule,
    MessagingModule,
    CampaignsModule,
    TemplatesModule,
    AutomationModule,
    AnalyticsModule,
    BillingModule,
    AdminModule,
    DomainsModule,
    ConversationsModule,
    WATemplatesModule,
    WorkspacesModule,
    UploadsModule,
    FormsModule,
    StorageModule,
  ],
  controllers: [HealthController, AuthDebugController],
  providers: [
    // Use custom user-based throttler guard globally
    // This makes rate limiting per-user for authenticated endpoints
    // and per-IP for public endpoints
    {
      provide: APP_GUARD,
      useClass: UserThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Apply HTTP logging to all routes
    consumer.apply(HttpLoggerMiddleware).forRoutes('*');
  }
}

