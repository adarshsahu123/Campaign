import { Module } from '@nestjs/common';
import { CampaignsService } from './campaigns.service';
import { CampaignsController } from './campaigns.controller';
import { EmailValidationService } from './services/email-validation.service';
import { MessagingModule } from '../messaging/messaging.module';

@Module({
  imports: [MessagingModule],
  controllers: [CampaignsController],
  providers: [
    CampaignsService,
    EmailValidationService,
  ],
  exports: [CampaignsService],
})
export class CampaignsModule {}

