import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { LoggerService } from '@/common/logger/logger.service';
import { AutomationExecutionService } from '../automation-execution.service';

@Processor('automation')
export class AutomationProcessor extends WorkerHost {
  constructor(
    private readonly logger: LoggerService,
    private readonly executionService: AutomationExecutionService,
  ) {
    super();
    this.logger.setContext('AutomationProcessor');
  }

  async process(job: Job) {
    const { runId, nodeId } = job.data;

    this.logger.log(`Processing automation job: ${job.id} for run ${runId}, node ${nodeId}`);

    try {
      await this.executionService.executeStep(runId, nodeId);
    } catch (error: any) {
      this.logger.error(`Error processing automation job ${job.id}: ${error.message}`, error.stack);
      throw error; // Retry will be handled by BullMQ
    }
  }
}







