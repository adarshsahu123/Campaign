import { Module } from '@nestjs/common';
import { WATemplatesController } from './wa-templates.controller';
import { MetaTemplateService } from '../messaging/providers/whatsapp/meta-template.service';
import { DatabaseModule } from '@/common/database/database.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [DatabaseModule, ConfigModule],
  controllers: [WATemplatesController],
  providers: [MetaTemplateService],
  exports: [MetaTemplateService],
})
export class WATemplatesModule {}

