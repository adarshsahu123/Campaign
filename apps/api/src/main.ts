import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { LoggerService } from './common/logger/logger.service';
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true, // Buffer logs until logger is attached
  });

  // Use custom Winston logger
  const logger = app.get(LoggerService);
  app.useLogger(logger);
  logger.setContext('Bootstrap');

  // Global prefix
  app.setGlobalPrefix('api');

  // API Versioning
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // CORS
  // Use FRONTEND_URL (single source of truth for frontend URL)
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  app.enableCors({
    origin: frontendUrl,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Authorization'],
  });

  // Handle raw body for webhooks (Razorpay, Stripe, SNS, etc.)
  // Payment webhooks need raw body for signature verification
  // Note: This must be before other body parsers
  app.use('/api/v1/billing/webhook', express.raw({ type: 'application/json', limit: '10mb' }));
  
  // Handle SNS webhooks (they send as text/plain, not application/json)
  app.use(express.text({ type: 'text/plain', limit: '10mb' }));
  app.use((req: any, res: any, next: any) => {
    // Skip JSON parsing for Stripe webhook (needs raw body)
    if (req.path === '/api/v1/billing/webhook') {
      return next();
    }
    
    // If content-type is text/plain and body is a string, try to parse as JSON
    if (req.is('text/plain') && typeof req.body === 'string') {
      try {
        req.body = JSON.parse(req.body);
      } catch (e) {
        // If parsing fails, leave as string
      }
    }
    next();
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('VIZIQO API')
    .setDescription('Multi-Channel Marketing Automation API')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('auth', 'Authentication endpoints')
    .addTag('contacts', 'Contact management')
    .addTag('campaigns', 'Campaign management')
    .addTag('automation', 'Automation workflows')
    .addTag('templates', 'Email/SMS/WA templates')
    .addTag('analytics', 'Analytics and reporting')
    .addTag('billing', 'Billing and subscriptions')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = process.env.PORT || 4000;
  
  // Replay unprocessed webhooks on startup (disaster recovery)
  try {
    const { WebhookBackupService } = await import('./modules/messaging/webhooks/webhook-backup.service');
    const webhookBackup = app.get(WebhookBackupService);
    const unprocessed = await webhookBackup.getUnprocessedWebhooks(undefined, 1000);
    
    if (unprocessed.length > 0) {
      logger.log(`🔄 Found ${unprocessed.length} unprocessed webhooks, replaying...`);
      const replayed = await webhookBackup.replayUnprocessedWebhooks();
      logger.log(`✅ Replayed ${replayed} webhooks successfully`);
    } else {
      logger.log('✅ No unprocessed webhooks found');
    }
  } catch (error: any) {
    // Don't fail startup if webhook recovery fails
    logger.warn('⚠️ Could not check for unprocessed webhooks on startup:', error.message);
  }

  await app.listen(port);

  logger.log(`🚀 VIZIQO API running on http://localhost:${port}`);
  logger.log(`📚 API Docs available at http://localhost:${port}/docs`);
  
  // Debug: Check JWT_SECRET is loaded
  if (process.env.NODE_ENV === 'development') {
    const jwtSecret = process.env.JWT_SECRET;
    logger.log(`🔐 JWT_SECRET loaded: ${jwtSecret ? 'Yes' : 'No'} (${jwtSecret ? jwtSecret.substring(0, 10) + '...' : 'Missing'})`);
  }
}

// Handle unhandled promise rejections and uncaught exceptions
process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // Don't exit the process - let Winston handle it
});

process.on('uncaughtException', (error: Error) => {
  console.error('Uncaught Exception:', error);
  // Don't exit the process - let Winston handle it
});

bootstrap().catch((error) => {
  console.error('Failed to start application:', error);
  process.exit(1);
});

