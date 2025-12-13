import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { DatabaseModule } from '@/common/database/database.module';
import { MessagingModule } from '../messaging/messaging.module';
import { LoggerModule } from '@/common/logger/logger.module';

@Module({
  imports: [
    DatabaseModule,
    MessagingModule, // For MetaProvider and SendGridProvider
    LoggerModule,
  ],
  controllers: [ConversationsController],
  providers: [ConversationsService],
  exports: [ConversationsService],
})
export class ConversationsModule {}

