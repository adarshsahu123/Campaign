# High-Volume Webhook Implementation Guide

## 🎯 Overview

This guide explains the architecture and best practices for handling webhooks at scale (1000+ webhooks/second).

---

## 🏗️ Architecture

### Current vs High-Volume

**Before (Synchronous):**
```
Webhook → Controller → Service → Database → Response (slow, blocks)
```

**After (Asynchronous):**
```
Webhook → Quick Validation → Queue → Response (< 100ms)
                                ↓
                          Worker Pool (async processing)
```

---

## 🚀 Key Features

### 1. **Async Processing**
- **Goal**: Acknowledge webhook in < 100ms
- **How**: Queue immediately, process in background
- **Benefit**: Provider won't timeout or retry

```typescript
// Controller returns immediately
@Post('ses')
async handleSESWebhook(@Body() payload: any) {
  await this.webhookQueue.queueWebhook({ provider: 'ses', payload });
  return { status: 'accepted' }; // Returns in ~50ms
}

// Worker processes in background
@Processor('webhooks')
class WebhookProcessor {
  async process(job: Job) {
    await this.sesWebhookService.handleNotification(job.data.payload);
  }
}
```

### 2. **Idempotency**
- **Problem**: Providers may send same webhook multiple times
- **Solution**: Track processed webhook IDs in Redis
- **Benefit**: Prevents duplicate processing

```typescript
// Before processing
const alreadyProcessed = await this.idempotency.isProcessed(eventId);
if (alreadyProcessed) {
  return; // Skip duplicate
}

// After processing
await this.idempotency.markAsProcessed(eventId);
```

### 3. **Distributed Locking**
- **Problem**: Multiple workers might process same webhook
- **Solution**: Redis lock per webhook
- **Benefit**: Guarantees single processing

```typescript
const lockAcquired = await this.idempotency.acquireLock(eventId);
if (!lockAcquired) {
  throw new Error('Lock acquisition failed'); // Retry later
}

try {
  await this.processWebhook(payload);
} finally {
  await this.idempotency.releaseLock(eventId);
}
```

### 4. **Retry with Exponential Backoff**
- **Problem**: Transient failures (DB down, network issues)
- **Solution**: Automatic retries with increasing delays
- **Benefit**: Handles temporary issues gracefully

```typescript
await this.webhookQueue.add('webhook', payload, {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 2000, // 2s, 4s, 8s, 16s, 32s
  },
});
```

### 5. **Dead Letter Queue (DLQ)**
- **Problem**: Some webhooks will fail permanently
- **Solution**: Keep failed jobs for manual review
- **Benefit**: No data loss, can debug issues

```typescript
// Failed jobs are kept
removeOnFail: false,

// Get failed jobs
const failed = await this.webhookQueue.getFailedJobs();

// Manual retry
await this.webhookQueue.retryJob(jobId);
```

### 6. **Rate Limiting**
- **Problem**: Too many webhooks at once can overload DB
- **Solution**: Process at controlled rate
- **Benefit**: Stable system performance

```typescript
@Processor('webhooks', {
  concurrency: 50,  // Max 50 concurrent jobs
  limiter: {
    max: 200,       // Max 200 jobs
    duration: 1000, // Per second
  },
})
```

---

## 📊 Performance Metrics

### Response Times
- **Current**: 200-500ms (synchronous)
- **High-Volume**: 20-50ms (async)

### Throughput
- **Current**: ~10-20 webhooks/second
- **High-Volume**: 200+ webhooks/second per worker

### Scaling
- **Horizontal**: Add more workers
- **Vertical**: Increase concurrency per worker

---

## 🔧 Implementation Steps

### Step 1: Install Dependencies

```bash
cd apps/api
pnpm add @nestjs/bullmq bullmq ioredis @liaoliaots/nestjs-redis
```

### Step 2: Configure Redis

```typescript
// apps/api/src/app.module.ts
import { BullModule } from '@nestjs/bullmq';
import { RedisModule } from '@liaoliaots/nestjs-redis';

@Module({
  imports: [
    RedisModule.forRoot({
      config: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD,
      },
    }),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD,
      },
    }),
    BullModule.registerQueue({
      name: 'webhooks',
    }),
  ],
})
export class AppModule {}
```

### Step 3: Update Webhooks Module

```typescript
// apps/api/src/modules/messaging/webhooks/webhooks.module.ts
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { WebhooksControllerV2 } from './webhooks-v2.controller';
import { WebhookQueueService } from './webhook-queue.service';
import { WebhookIdempotencyService } from './webhook-idempotency.service';
import { WebhookProcessor } from './webhook.processor';
import { SESWebhookService } from './ses-webhook.service';
import { MSG91WebhookService } from './msg91-webhook.service';
import { GupshupWebhookService } from './gupshup-webhook.service';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'webhooks',
    }),
  ],
  controllers: [WebhooksControllerV2],
  providers: [
    WebhookQueueService,
    WebhookIdempotencyService,
    WebhookProcessor,
    SESWebhookService,
    MSG91WebhookService,
    GupshupWebhookService,
  ],
})
export class WebhooksModule {}
```

### Step 4: Environment Variables

```bash
# apps/api/.env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Optional: Redis SSL for production
REDIS_TLS=true
```

### Step 5: Replace Old Controller

Option A: Rename routes
- Old: `/api/v1/webhooks/ses`
- New: `/api/v2/webhooks/ses`

Option B: Replace entirely (update provider configs)

---

## 📈 Monitoring

### Queue Dashboard

BullMQ comes with a web dashboard:

```bash
pnpm add @bull-board/api @bull-board/nestjs @bull-board/express
```

```typescript
// Add to app.module.ts
import { BullBoardModule } from '@bull-board/nestjs';
import { ExpressAdapter } from '@bull-board/express';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';

@Module({
  imports: [
    BullBoardModule.forRoot({
      route: '/queues',
      adapter: ExpressAdapter,
    }),
    BullBoardModule.forFeature({
      name: 'webhooks',
      adapter: BullMQAdapter,
    }),
  ],
})
```

Access at: `http://localhost:4000/queues`

### Metrics to Track

```typescript
// Get queue metrics
const metrics = await this.webhookQueue.getMetrics();
/*
{
  waiting: 100,     // Queued
  active: 50,       // Processing
  completed: 1000,  // Done
  failed: 5,        // Failed
  delayed: 10,      // Scheduled for retry
}
*/
```

---

## 🔒 Security Best Practices

### 1. Validate Webhook Signatures

```typescript
// For SES
import { validateSnsSignature } from 'aws-sns-validator';

if (messageType === 'Notification') {
  const isValid = await validateSnsSignature(payload);
  if (!isValid) {
    throw new UnauthorizedException('Invalid signature');
  }
}
```

### 2. Rate Limit Incoming Webhooks

```typescript
import { ThrottlerGuard } from '@nestjs/throttler';

@UseGuards(ThrottlerGuard)
@Throttle(1000, 60) // Max 1000 webhooks per minute per IP
@Post('ses')
async handleSESWebhook() { }
```

### 3. Use API Keys (Optional)

```typescript
@Post('webhooks/:provider')
async handleWebhook(
  @Param('provider') provider: string,
  @Headers('x-webhook-secret') secret: string,
) {
  if (secret !== process.env.WEBHOOK_SECRET) {
    throw new UnauthorizedException();
  }
}
```

---

## 🎯 Scaling Strategy

### Single Server (0-100 webhooks/sec)
- 1 API instance
- 1 Worker instance
- Local Redis

### Small Cluster (100-500 webhooks/sec)
- 2 API instances (load balanced)
- 3 Worker instances
- Redis Cluster (3 nodes)

### Large Cluster (500+ webhooks/sec)
- 5+ API instances (auto-scaling)
- 10+ Worker instances (auto-scaling)
- Redis Cluster (6+ nodes)
- Database read replicas

---

## 🐛 Debugging

### Check Queue Status

```bash
# In Redis CLI
redis-cli
> KEYS bull:webhooks:*
> LLEN bull:webhooks:waiting
> LLEN bull:webhooks:failed
```

### View Failed Jobs

```typescript
const failed = await this.webhookQueue.getFailedJobs(50);
for (const job of failed) {
  console.log(`Job ${job.id}: ${job.error}`);
  console.log('Payload:', job.data);
}
```

### Manual Retry

```typescript
await this.webhookQueue.retryJob(jobId);
```

---

## 📚 Additional Resources

- [BullMQ Documentation](https://docs.bullmq.io/)
- [Redis Best Practices](https://redis.io/docs/manual/patterns/)
- [AWS SES Webhooks](https://docs.aws.amazon.com/ses/latest/dg/event-publishing-retrieving-sns.html)

---

## ✅ Migration Checklist

- [ ] Install dependencies (`bullmq`, `ioredis`, etc.)
- [ ] Configure Redis connection
- [ ] Add queue services (queue, idempotency, processor)
- [ ] Update webhooks module
- [ ] Test with low volume
- [ ] Monitor queue metrics
- [ ] Update provider webhook URLs (if needed)
- [ ] Scale workers based on load
- [ ] Set up alerting for failed jobs
- [ ] Configure dead letter queue handling

---

**Need help implementing? Let me know which step you'd like to start with!**

