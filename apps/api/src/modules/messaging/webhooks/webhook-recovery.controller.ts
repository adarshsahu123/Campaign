import { Controller, Post, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { WebhookBackupService } from './webhook-backup.service';
import { WebhookQueueService } from './webhook-queue.service';

// TODO: Add admin authentication guard
// @UseGuards(AdminGuard)
@ApiTags('admin/webhooks')
@Controller('admin/webhooks')
export class WebhookRecoveryController {
  constructor(
    private readonly webhookBackup: WebhookBackupService,
    private readonly webhookQueue: WebhookQueueService,
  ) {}

  @Post('replay')
  @ApiOperation({ summary: 'Replay unprocessed webhooks' })
  @ApiQuery({ name: 'provider', required: false, enum: ['ses', 'msg91', 'gupshup'] })
  async replayUnprocessed(@Query('provider') provider?: string) {
    const count = await this.webhookBackup.replayUnprocessedWebhooks(provider);
    return {
      status: 'ok',
      replayed: count,
      message: `Successfully replayed ${count} webhooks`,
    };
  }

  @Get('unprocessed')
  @ApiOperation({ summary: 'Get unprocessed webhooks' })
  @ApiQuery({ name: 'provider', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getUnprocessed(
    @Query('provider') provider?: string,
    @Query('limit') limit?: string,
  ): Promise<{ count: number; webhooks: any[] }> {
    const webhooks = await this.webhookBackup.getUnprocessedWebhooks(
      provider,
      limit ? parseInt(limit) : 100,
    );
    return {
      count: webhooks.length,
      webhooks,
    };
  }

  @Get('metrics')
  @ApiOperation({ summary: 'Get webhook queue metrics' })
  async getMetrics() {
    const metrics = await this.webhookQueue.getMetrics();
    return {
      status: 'ok',
      metrics,
    };
  }

  @Get('failed')
  @ApiOperation({ summary: 'Get failed webhook jobs' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getFailedJobs(@Query('limit') limit?: string) {
    const failed = await this.webhookQueue.getFailedJobs(
      limit ? parseInt(limit) : 50,
    );
    return {
      count: failed.length,
      failed,
    };
  }

  @Post('retry/:jobId')
  @ApiOperation({ summary: 'Retry a failed webhook job' })
  async retryJob(@Query('jobId') jobId: string) {
    await this.webhookQueue.retryJob(jobId);
    return {
      status: 'ok',
      message: `Job ${jobId} queued for retry`,
    };
  }

  @Post('clean')
  @ApiOperation({ summary: 'Clean old webhook jobs' })
  async cleanOldJobs() {
    await this.webhookQueue.cleanOldJobs();
    return {
      status: 'ok',
      message: 'Old jobs cleaned successfully',
    };
  }
}

