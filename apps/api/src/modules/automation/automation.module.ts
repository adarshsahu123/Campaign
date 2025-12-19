import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { AutomationController } from './automation.controller';
import { AutomationService } from './automation.service';
import { AutomationExecutionService } from './automation-execution.service';
import { AutomationTriggerService } from './automation-trigger.service';
import { AutomationActionService } from './services/automation-action.service';
import { AutomationTemplatesService } from './services/automation-templates.service';
import { DateMatchTriggerService } from './services/date-match-trigger.service';
import { AutomationProcessor } from './processors/automation.processor';
import { DatabaseModule } from '@/common/database/database.module';
import { LoggerModule } from '@/common/logger/logger.module';
import { MessagingModule } from '../messaging/messaging.module';

@Module({
  imports: [
    DatabaseModule,
    LoggerModule,
    ScheduleModule.forRoot(), // Enable cron jobs for date match triggers
    forwardRef(() => MessagingModule),
    BullModule.registerQueue({ name: 'automation' }),
  ],
  controllers: [AutomationController],
  providers: [
    AutomationService,
    AutomationExecutionService,
    AutomationTriggerService,
    AutomationActionService,
    AutomationTemplatesService,
    DateMatchTriggerService,
    AutomationProcessor,
  ],
  exports: [AutomationService, AutomationTriggerService],
})
export class AutomationModule {}
