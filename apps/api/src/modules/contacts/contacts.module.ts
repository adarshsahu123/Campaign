import { Module } from '@nestjs/common';
import { ContactsService } from './contacts.service';
import { ContactsController } from './contacts.controller';
import { UnsubscribeService } from './unsubscribe.service';
import { UnsubscribeController } from './unsubscribe.controller';

@Module({
  controllers: [ContactsController, UnsubscribeController],
  providers: [ContactsService, UnsubscribeService],
  exports: [ContactsService, UnsubscribeService],
})
export class ContactsModule {}

