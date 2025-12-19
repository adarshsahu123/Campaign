import { Module, forwardRef } from '@nestjs/common';
import { FormsController } from './forms.controller';
import { FormsService } from './forms.service';
import { ContactsModule } from '../contacts/contacts.module';
import { AutomationModule } from '../automation/automation.module';

@Module({
  imports: [forwardRef(() => ContactsModule), forwardRef(() => AutomationModule)],
  controllers: [FormsController],
  providers: [FormsService],
  exports: [FormsService],
})
export class FormsModule {}





