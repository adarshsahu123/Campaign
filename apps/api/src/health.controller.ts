import { Controller, Get, Inject, forwardRef } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import {
  HealthCheck,
  HealthCheckService,
  MemoryHealthIndicator,
  DiskHealthIndicator,
} from '@nestjs/terminus';
import { DatabaseService } from './common/database/database.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { WebhookQueueService } from './modules/messaging/webhooks/webhook-queue.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private memory: MemoryHealthIndicator,
    private disk: DiskHealthIndicator,
    private db: DatabaseService,
    @InjectQueue('webhooks') private webhookQueue: Queue,
    @Inject(forwardRef(() => WebhookQueueService))
    private readonly webhookQueueService: WebhookQueueService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Comprehensive health check' })
  @HealthCheck()
  async check() {
    return this.health.check([
      // Check database connection
      async () => {
        try {
          // Simple connection check for PostgreSQL
          await this.db.$queryRaw`SELECT 1`;
          return {
            database: {
              status: 'up',
            },
          };
        } catch (error: any) {
          return {
            database: {
              status: 'down',
              message: error.message,
            },
          };
        }
      },

      // Check Redis connection (via queue)
      async () => {
        try {
          const client = await this.webhookQueue.client;
          await client.ping();
          return {
            redis: {
              status: 'up',
            },
          };
        } catch (error: any) {
          return {
            redis: {
              status: 'down',
              message: error.message,
            },
          };
        }
      },

      // Check memory usage
      () => this.memory.checkHeap('memory_heap', 300 * 1024 * 1024), // 300MB
      () => this.memory.checkRSS('memory_rss', 500 * 1024 * 1024), // 500MB

      // Check disk space (alert if less than 10% free)
      () => this.disk.checkStorage('disk', { thresholdPercent: 0.9, path: '/' }),

      // Check queue depth (alert if too many pending jobs)
      async () => {
        try {
          const waiting = await this.webhookQueue.getWaitingCount();
          const active = await this.webhookQueue.getActiveCount();
          const failed = await this.webhookQueue.getFailedCount();
          const totalPending = waiting + active;

          // Alert if more than 1000 pending jobs
          if (totalPending > 1000) {
            return {
              queue: {
                status: 'degraded',
                waiting: String(waiting),
                active: String(active),
                failed: String(failed),
                totalPending: String(totalPending),
                message: 'High queue backlog detected',
              },
            } as any;
          }

          return {
            queue: {
              status: 'up',
              waiting: String(waiting),
              active: String(active),
              failed: String(failed),
              totalPending: String(totalPending),
            },
          } as any;
        } catch (error: any) {
          return {
            queue: {
              status: 'down',
              message: error.message,
            },
          } as any;
        }
      },
    ]);
  }

  @Get('simple')
  @ApiOperation({ summary: 'Simple health check (fast)' })
  simple() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'viziqo-api',
      version: '0.1.0',
      uptime: process.uptime(),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe (for Kubernetes)' })
  @HealthCheck()
  async ready() {
    // Only check critical dependencies
    return this.health.check([
      async () => {
        try {
          // Simple connection check for PostgreSQL
          await this.db.$queryRaw`SELECT 1`;
          return { database: { status: 'up' } };
        } catch (error: any) {
          throw new Error('Database not ready');
        }
      },
      async () => {
        try {
          const client = await this.webhookQueue.client;
          await client.ping();
          return { redis: { status: 'up' } };
        } catch (error: any) {
          throw new Error('Redis not ready');
        }
      },
    ]);
  }

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe (for Kubernetes)' })
  live() {
    // Simple check - is the service running?
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('webhooks/metrics')
  @ApiOperation({ summary: 'Webhook queue metrics for auto-scaling' })
  async getWebhookMetrics() {
    try {
      const metrics = await this.webhookQueueService.getMetrics();
      const queueDepth = metrics.waiting + metrics.active;
      
      // Calculate processing rate (webhooks per second)
      // This is a simple calculation - in production, use a time-windowed average
      const processingRate = metrics.active > 0 ? metrics.active / 10 : 0; // Rough estimate
      
      // Calculate recommended instances based on queue depth
      const webhooksPerInstance = 2000; // Each instance can handle ~2000 queued webhooks
      const minInstances = 3;
      const maxInstances = 20;
      const recommendedInstances = Math.max(
        minInstances,
        Math.min(maxInstances, Math.ceil(queueDepth / webhooksPerInstance))
      );
      
      // Calculate processing lag (seconds)
      const processingLag = processingRate > 0 ? queueDepth / processingRate : 0;
      
      return {
        status: 'ok',
        queue: {
          depth: queueDepth,
          waiting: metrics.waiting,
          active: metrics.active,
          completed: metrics.completed,
          failed: metrics.failed,
        },
        processing: {
          rate: processingRate,
          lag: Math.round(processingLag),
          lagStatus: processingLag > 60 ? 'high' : processingLag > 30 ? 'medium' : 'low',
        },
        scaling: {
          currentInstances: process.env.REPLICA_COUNT ? parseInt(process.env.REPLICA_COUNT) : 3,
          recommendedInstances,
          shouldScaleUp: queueDepth > 5000,
          shouldScaleDown: queueDepth < 500,
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error: any) {
      return {
        status: 'error',
        message: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
