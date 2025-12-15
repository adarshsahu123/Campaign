import { Module, forwardRef } from '@nestjs/common';
import { ContactsService } from './contacts.service';
import { ContactsController } from './contacts.controller';
import { UnsubscribeService } from './unsubscribe.service';
import { UnsubscribeController } from './unsubscribe.controller';
import { AutomationModule } from '../automation/automation.module';

@Module({
  imports: [forwardRef(() => AutomationModule)],
  controllers: [ContactsController, UnsubscribeController],
  providers: [ContactsService, UnsubscribeService],
  exports: [ContactsService, UnsubscribeService],
})
export class ContactsModule {}

