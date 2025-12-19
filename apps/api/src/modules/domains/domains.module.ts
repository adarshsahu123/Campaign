import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DomainsController } from './domains.controller';
import { DomainsService } from './domains.service'; // AWS SES
import { SendGridDomainsService } from './sendgrid-domains.service'; // SendGrid
import { DomainsServiceFactory } from './domains-factory.service';
import { LoggerModule } from '@/common/logger/logger.module';
import { DatabaseModule } from '@/common/database/database.module';

@Module({
  imports: [
    ConfigModule,
    LoggerModule,
    DatabaseModule,
  ],
  controllers: [DomainsController],
  providers: [
    DomainsService, // AWS SES implementation
    SendGridDomainsService, // SendGrid implementation
    DomainsServiceFactory, // Factory to switch between providers
  ],
  exports: [
    DomainsService,
    SendGridDomainsService,
    DomainsServiceFactory,
  ],
})
export class DomainsModule {}

