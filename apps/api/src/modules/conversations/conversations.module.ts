import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { DatabaseModule } from '@/common/database/database.module';
import { MessagingModule } from '../messaging/messaging.module';
import { LoggerModule } from '@/common/logger/logger.module';
import { StorageModule } from '@/common/storage/storage.module';

@Module({
  imports: [
    DatabaseModule,
    MessagingModule, // For MetaProvider and SendGridProvider
    LoggerModule,
    StorageModule, // For S3StorageService
  ],
  controllers: [ConversationsController],
  providers: [ConversationsService],
  exports: [ConversationsService],
})
export class ConversationsModule {}

