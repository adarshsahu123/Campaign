# Webhook Disaster Recovery Guide

## 🚨 Problem: What if the app is down when webhooks arrive?

When your application is down (deployment, crash, maintenance), incoming webhooks will fail. This guide covers strategies to prevent data loss.

---

## 📊 Failure Scenarios & Impact

### Scenario 1: Brief Downtime (< 5 minutes)
**Example**: Quick deployment, app restart

**Impact**: ✅ Minimal
- Providers retry automatically
- Most webhooks recovered

**Action**: None needed

---

### Scenario 2: Extended Downtime (5-60 minutes)
**Example**: Database migration, infrastructure issue

**Impact**: ⚠️ Moderate
- Some webhooks may be lost
- Depends on provider retry policy

**Action**: Check provider logs, replay if needed

---

### Scenario 3: Long Downtime (> 1 hour)
**Example**: Major incident, data center outage

**Impact**: ❌ High
- Many webhooks lost
- Campaign analytics incomplete
- Delivery status unknown

**Action**: Urgent recovery needed

---

## 🛡️ Prevention Strategies

### Strategy 1: Multiple App Instances (Recommended)

**Setup**: Load balancer + 3 API instances

```
Provider → Load Balancer → API Instance 1 ✅
                         → API Instance 2 ❌ (deploying)
                         → API Instance 3 ✅
```

**Benefits:**
- ✅ Zero downtime deployments
- ✅ If 1 instance fails, others handle requests
- ✅ 99.9% uptime

**Cost**: $150-300/month (3 small instances)

**Setup:**
```yaml
# docker-compose.yml
version: '3.8'
services:
  api-1:
    image: viziqo-api
    ports: ["4001:4000"]
    
  api-2:
    image: viziqo-api
    ports: ["4002:4000"]
    
  api-3:
    image: viziqo-api
    ports: ["4003:4000"]
    
  nginx:
    image: nginx
    ports: ["80:80"]
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
```

```nginx
# nginx.conf
upstream api {
  server api-1:4000;
  server api-2:4000;
  server api-3:4000;
}

server {
  listen 80;
  location / {
    proxy_pass http://api;
  }
}
```

---

### Strategy 2: Health Checks + Auto-Restart

**Setup**: Monitor health, auto-restart on failure

```typescript
// health.controller.ts
@Controller('health')
export class HealthController {
  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.db.pingCheck('database'),
      () => this.redis.pingCheck('redis'),
      () => this.memory.checkHeap('memory', 150 * 1024 * 1024),
    ]);
  }
}
```

**Docker:**
```yaml
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:4000/health"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 40s
restart: always
```

**Kubernetes:**
```yaml
livenessProbe:
  httpGet:
    path: /health
    port: 4000
  initialDelaySeconds: 30
  periodSeconds: 10
readinessProbe:
  httpGet:
    path: /health
    port: 4000
  initialDelaySeconds: 5
  periodSeconds: 5
```

---

### Strategy 3: Webhook Backup Store

**Store all incoming webhooks in database BEFORE processing**

```typescript
@Post('ses')
async handleSESWebhook(@Body() payload: any) {
  // 1. Backup immediately (even if processing fails)
  const backupId = await this.webhookBackup.backupWebhook({
    provider: 'ses',
    payload,
    receivedAt: new Date(),
  });

  try {
    // 2. Process webhook
    await this.sesWebhookService.handleNotification(payload);
    
    // 3. Mark as processed
    await this.webhookBackup.markProcessed(backupId);
  } catch (error) {
    // 4. Mark as failed (can replay later)
    await this.webhookBackup.markFailed(backupId, error.message);
    throw error;
  }

  return { status: 'ok' };
}
```

**Recovery:**
```typescript
// After app comes back online
await this.webhookBackup.replayUnprocessedWebhooks();
```

**Schema:**
```prisma
model WebhookBackup {
  id            String   @id @default(auto()) @map("_id") @db.ObjectId
  provider      String   // 'ses', 'msg91', 'gupshup'
  payload       Json     // Full webhook payload
  receivedAt    DateTime
  processedAt   DateTime?
  status        String   // 'PENDING', 'PROCESSED', 'FAILED'
  errorMessage  String?
  headers       Json?
  
  @@index([status])
  @@index([receivedAt])
}
```

---

### Strategy 4: Provider-Specific Solutions

#### AWS SES (via SNS)

**Configure SNS Topic with HTTP retry policy:**
```json
{
  "DeliveryPolicy": {
    "healthyRetryPolicy": {
      "numRetries": 100,
      "minDelayTarget": 20,
      "maxDelayTarget": 3600
    }
  }
}
```

**Reality Check:**
- HTTP/S retries: **Hours-scale** with exponential backoff (not days)
- Extended retention: Use **SNS → SQS → Poll** pattern for 14-day retention
- SQS DLQ: For permanent failures

**Best Practice:**
```
SES → SNS Topic → HTTP Subscription (your webhook, hours of retries)
              └─→ SQS Queue (14-day retention, poll-based)
                     └─→ SQS DLQ (permanent failures)
```

**Benefits:**
- HTTP webhook: Fast, real-time, hours of retries
- SQS fallback: Extended retention, guaranteed delivery
- DLQ: Manual review of failures

#### MSG91 (Manual Recovery)

**Limited retries (3 attempts over 1 hour)**

**Recovery options:**
1. Check MSG91 dashboard for failed webhooks
2. Export delivery reports
3. Import into your system

**API:**
```bash
# Get delivery reports for a campaign
curl -X GET "https://api.msg91.com/api/v5/report/request_id/{request_id}" \
  -H "authkey: YOUR_AUTH_KEY"
```

#### Gupshup (Message Status API)

**Recovery options:**
1. Poll message status API
2. Check dashboard

**API:**
```bash
# Get message status
curl -X GET "https://api.gupshup.io/sm/api/v1/msg/{messageId}" \
  -H "apikey: YOUR_API_KEY"
```

---

## 🔧 Implementation: Complete Solution

### 1. Add Webhook Backup to Schema

```prisma
// packages/database/prisma/schema.prisma
model WebhookBackup {
  id            String   @id @default(auto()) @map("_id") @db.ObjectId
  provider      String
  payload       Json
  receivedAt    DateTime
  processedAt   DateTime?
  status        String   @default("PENDING")
  errorMessage  String?
  headers       Json?
  
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@index([status])
  @@index([provider])
  @@index([receivedAt])
}
```

### 2. Update Webhook Controller

```typescript
// webhooks.controller.ts
@Post('ses')
async handleSESWebhook(@Body() payload: any, @Headers() headers: any) {
  // Backup first
  const backupId = await this.webhookBackup.backupWebhook({
    provider: 'ses',
    payload,
    receivedAt: new Date(),
    headers,
  });

  try {
    // Process
    await this.sesWebhookService.handleNotification(payload);
    await this.webhookBackup.markProcessed(backupId);
    return { status: 'ok' };
  } catch (error: any) {
    await this.webhookBackup.markFailed(backupId, error.message);
    throw error;
  }
}
```

### 3. Add Recovery Endpoint

```typescript
// recovery.controller.ts
@Controller('admin/webhooks')
@UseGuards(AdminGuard)
export class WebhookRecoveryController {
  @Post('replay')
  async replayUnprocessed(@Query('provider') provider?: string) {
    const count = await this.webhookBackup.replayUnprocessedWebhooks(provider);
    return { 
      status: 'ok', 
      replayed: count,
      message: `Replayed ${count} webhooks` 
    };
  }

  @Get('unprocessed')
  async getUnprocessed(@Query('provider') provider?: string) {
    const webhooks = await this.webhookBackup.getUnprocessedWebhooks(provider);
    return { 
      count: webhooks.length,
      webhooks 
    };
  }
}
```

### 4. Add Monitoring

```typescript
// webhook-monitor.service.ts
@Injectable()
export class WebhookMonitorService {
  @Cron('*/5 * * * *') // Every 5 minutes
  async checkUnprocessedWebhooks() {
    const unprocessed = await this.webhookBackup.getUnprocessedWebhooks();
    
    if (unprocessed.length > 100) {
      // Alert: Too many unprocessed webhooks
      await this.alerting.send({
        type: 'webhook_backlog',
        count: unprocessed.length,
        severity: 'high',
      });
    }
  }

  @Cron('0 0 * * *') // Daily at midnight
  async cleanOldBackups() {
    await this.webhookBackup.cleanOldBackups();
  }
}
```

---

## 📈 Comparison: Strategies

| Strategy | Cost | Complexity | Reliability | Recommended |
|----------|------|------------|-------------|-------------|
| **Multiple Instances** | $$$ | Medium | 99.9% | ✅ Yes |
| **Health Checks** | $ | Low | 95% | ✅ Yes |
| **Webhook Backup** | $ | Medium | 99% | ✅ Yes (with backup) |
| **Provider Retries** | Free | None | 80-95% | ⚠️ Not enough |

---

## 🎯 Recommended Setup

### For Production:

1. **Multiple Instances** (2-3 servers)
2. **Health Checks** + Auto-restart
3. **Webhook Backup** (for recovery)
4. **Configure Provider Retries** (AWS SNS especially)

**Total Cost**: ~$200/month
**Uptime**: 99.9%
**Data Loss**: < 0.1%

### For Development:

1. **Single Instance**
2. **Health Checks** + Auto-restart
3. **Rely on Provider Retries**

**Total Cost**: ~$50/month
**Uptime**: 95%
**Acceptable for dev/test**

---

## 🚨 What to Do If App Was Down

### Immediate Actions (0-1 hour):

1. **Check if webhooks are still coming in**
   ```bash
   # Check logs
   tail -f /var/log/api.log | grep "Received.*webhook"
   ```

2. **Replay unprocessed webhooks**
   ```bash
   curl -X POST http://localhost:4000/admin/webhooks/replay
   ```

3. **Check provider dashboards**
   - AWS SNS: Check delivery failures
   - MSG91: Check dashboard
   - Gupshup: Check message status

### Recovery Actions (1-24 hours):

1. **Export provider delivery reports**
2. **Identify missing webhooks**
3. **Poll provider APIs for missing status**
4. **Update database manually if needed**

### Long-term Actions:

1. **Review incident**
2. **Implement prevention strategies**
3. **Set up monitoring/alerts**
4. **Document runbook**

---

## ✅ Checklist: Production Readiness

- [ ] Multiple app instances deployed
- [ ] Load balancer configured
- [ ] Health checks enabled
- [ ] Auto-restart configured
- [ ] Webhook backup implemented
- [ ] Recovery endpoint created
- [ ] Monitoring alerts set up
- [ ] Provider retry policies configured
- [ ] Incident runbook documented
- [ ] Team trained on recovery process

---

## 📚 Additional Resources

- [AWS SNS Delivery Policies](https://docs.aws.amazon.com/sns/latest/dg/sns-message-delivery-retries.html)
- [Kubernetes Liveness/Readiness Probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
- [High Availability Architecture Patterns](https://docs.aws.amazon.com/whitepapers/latest/real-time-communication-on-aws/high-availability-and-scalability-on-aws.html)

---

**Remember**: Zero downtime is achievable with proper architecture! 🚀

