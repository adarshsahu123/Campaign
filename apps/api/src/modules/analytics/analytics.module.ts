import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from '@/common/database/database.module';
import { LoggerModule } from '@/common/logger/logger.module';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { ScheduledReportsController } from './scheduled-reports.controller';
import { ScheduledReportsService } from './scheduled-reports.service';

@Module({
  imports: [
    DatabaseModule,
    LoggerModule,
    ScheduleModule.forRoot(), // Enable cron jobs
  ],
  controllers: [AnalyticsController, ScheduledReportsController],
  providers: [AnalyticsService, ScheduledReportsService],
  exports: [AnalyticsService, ScheduledReportsService],
})
export class AnalyticsModule {}

