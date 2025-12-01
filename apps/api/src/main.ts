import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Global prefix
  app.setGlobalPrefix('api');

  // API Versioning
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // CORS
  app.enableCors({
    origin: process.env.APP_URL || 'http://localhost:3000',
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Authorization'],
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
  await app.listen(port);

  console.log(`🚀 VIZIQO API running on http://localhost:${port}`);
  console.log(`📚 API Docs available at http://localhost:${port}/docs`);
  
  // Debug: Check JWT_SECRET is loaded
  if (process.env.NODE_ENV === 'development') {
    const jwtSecret = process.env.JWT_SECRET;
    console.log(`🔐 JWT_SECRET loaded: ${jwtSecret ? 'Yes' : 'No'} (${jwtSecret ? jwtSecret.substring(0, 10) + '...' : 'Missing'})`);
  }
}

bootstrap();

