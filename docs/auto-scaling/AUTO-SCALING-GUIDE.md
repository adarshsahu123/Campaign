# 🚀 Auto-Scaling Configuration Guide

**Goal:** Automatically scale API instances and workers based on traffic and queue depth.

---

## ✅ **What's Already Auto-Scaling Ready**

### **1. Architecture** ✅
- ✅ **Stateless API instances** - Can scale horizontally
- ✅ **Shared Redis queue** - All instances consume from same queue
- ✅ **Health checks** - Required for auto-scaling
- ✅ **Load balancer** - Distributes traffic automatically
- ✅ **Database connection pooling** - Handles multiple instances

### **2. Queue System** ✅
- ✅ **BullMQ workers** - Each instance has its own worker
- ✅ **Distributed processing** - Workers compete for jobs
- ✅ **Idempotency** - Safe for concurrent processing
- ✅ **No shared state** - Workers are independent

### **3. Current Capacity**
- **API Instances:** 3 fixed instances
- **Workers per instance:** 100 concurrent
- **Total capacity:** 300 concurrent webhooks
- **Rate limit:** 500 webhooks/second per instance = 1500/second total

---

## ⚠️ **Current Limitations**

### **1. Fixed Instance Count**
- Docker Compose: Fixed 3 instances
- No automatic scaling based on load
- Manual scaling required

### **2. No Queue-Based Scaling**
- Doesn't scale based on queue depth
- Doesn't scale based on processing lag

### **3. No Metrics for Auto-Scaling**
- No queue depth metrics exposed
- No CPU/memory metrics for scaling decisions

---

## 🎯 **Auto-Scaling Solutions**

### **Option 1: Kubernetes HPA (Recommended for Production)**

**Best for:** Cloud deployments (AWS EKS, GKE, AKS)

**File:** `k8s/hpa-api.yaml`

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: viziqo-api-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: viziqo-api
  minReplicas: 3
  maxReplicas: 20
  metrics:
    # Scale based on CPU
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
    
    # Scale based on memory
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 80
    
    # Scale based on queue depth (custom metric)
    - type: Pods
      pods:
        metric:
          name: webhook_queue_depth
        target:
          type: AverageValue
          averageValue: "1000" # Scale up if queue > 1000
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300  # Wait 5 min before scaling down
      policies:
      - type: Percent
        value: 50  # Scale down max 50% at a time
        periodSeconds: 60
    scaleUp:
      stabilizationWindowSeconds: 0  # Scale up immediately
      policies:
      - type: Percent
        value: 100  # Can double instances
        periodSeconds: 30
      - type: Pods
        value: 2  # Or add 2 pods at a time
        periodSeconds: 30
      selectPolicy: Max  # Use most aggressive policy
```

**Benefits:**
- ✅ Automatic scaling based on metrics
- ✅ Handles traffic spikes
- ✅ Cost-efficient (scale down when not needed)

---

### **Option 2: Docker Swarm Auto-Scaling**

**Best for:** Docker Swarm deployments

**File:** `docker-compose.swarm.yml`

```yaml
version: '3.8'

services:
  api:
    image: viziqo-api:latest
    deploy:
      replicas: 3
      update_config:
        parallelism: 1
        delay: 10s
        failure_action: rollback
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3
      resources:
        limits:
          cpus: '2'
          memory: 2G
        reservations:
          cpus: '0.5'
          memory: 512M
      placement:
        constraints:
          - node.role == worker
    # ... rest of config
```

**Note:** Docker Swarm doesn't have built-in auto-scaling. Use external tools like:
- **Docker Swarm Autoscaler** (third-party)
- **Portainer** (with auto-scaling plugin)
- **Custom scripts** (monitor metrics, scale via API)

---

### **Option 3: Custom Auto-Scaler Service** (Works with Docker Compose)

**Best for:** Any deployment (Docker Compose, VMs, etc.)

**File:** `apps/api/src/modules/messaging/webhooks/webhook-autoscaler.service.ts`

```typescript
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { WebhookQueueService } from './webhook-queue.service';

@Injectable()
export class WebhookAutoScalerService {
  private readonly logger = new Logger(WebhookAutoScalerService.name);
  private readonly SCALE_UP_THRESHOLD = 5000; // Queue depth
  private readonly SCALE_DOWN_THRESHOLD = 500; // Queue depth
  private readonly MIN_INSTANCES = 3;
  private readonly MAX_INSTANCES = 20;

  constructor(
    private readonly webhookQueue: WebhookQueueService,
  ) {}

  @Cron('*/30 * * * * *') // Every 30 seconds
  async checkAndScale() {
    try {
      const metrics = await this.webhookQueue.getMetrics();
      const queueDepth = metrics.waiting + metrics.active;
      
      this.logger.log(`Queue depth: ${queueDepth}, Active: ${metrics.active}, Waiting: ${metrics.waiting}`);

      // Get current instance count (from environment or API)
      const currentInstances = await this.getCurrentInstanceCount();
      
      // Scale up if queue is too deep
      if (queueDepth > this.SCALE_UP_THRESHOLD && currentInstances < this.MAX_INSTANCES) {
        const instancesToAdd = Math.min(
          Math.ceil(queueDepth / 2000), // 1 instance per 2000 queued webhooks
          this.MAX_INSTANCES - currentInstances
        );
        
        this.logger.warn(`⚠️ Queue depth ${queueDepth} > ${this.SCALE_UP_THRESHOLD}. Scaling up by ${instancesToAdd} instances.`);
        await this.scaleUp(instancesToAdd);
      }
      
      // Scale down if queue is low
      if (queueDepth < this.SCALE_DOWN_THRESHOLD && currentInstances > this.MIN_INSTANCES) {
        const instancesToRemove = Math.min(
          currentInstances - this.MIN_INSTANCES,
          Math.floor((this.SCALE_DOWN_THRESHOLD - queueDepth) / 1000) // Remove 1 per 1000 below threshold
        );
        
        if (instancesToRemove > 0) {
          this.logger.log(`✅ Queue depth ${queueDepth} < ${this.SCALE_DOWN_THRESHOLD}. Scaling down by ${instancesToRemove} instances.`);
          await this.scaleDown(instancesToRemove);
        }
      }
    } catch (error: any) {
      this.logger.error('Auto-scaling check failed:', error);
    }
  }

  private async getCurrentInstanceCount(): Promise<number> {
    // Option 1: Read from environment (if set by orchestrator)
    const envCount = process.env.REPLICA_COUNT;
    if (envCount) {
      return parseInt(envCount);
    }

    // Option 2: Query load balancer/API
    // This would require integration with your infrastructure
    // For now, return a default
    return 3;
  }

  private async scaleUp(count: number): Promise<void> {
    // This would trigger scaling via:
    // - Kubernetes API
    // - Docker Swarm API
    // - Cloud provider API (AWS ECS, GCP Cloud Run, etc.)
    // - Custom deployment script
    
    this.logger.log(`Scaling up by ${count} instances (implementation depends on infrastructure)`);
    
    // Example: Call infrastructure API
    // await this.infrastructureClient.scaleDeployment('viziqo-api', count);
  }

  private async scaleDown(count: number): Promise<void> {
    this.logger.log(`Scaling down by ${count} instances (implementation depends on infrastructure)`);
    
    // Example: Call infrastructure API
    // await this.infrastructureClient.scaleDeployment('viziqo-api', -count);
  }
}
```

---

## 📊 **Auto-Scaling Metrics**

### **Metrics to Monitor:**

1. **Queue Depth** (Primary)
   - Threshold: Scale up if > 5000, down if < 500
   - Most important for webhook processing

2. **CPU Usage** (Secondary)
   - Threshold: Scale up if > 70%, down if < 30%
   - Indicates instance load

3. **Memory Usage** (Secondary)
   - Threshold: Scale up if > 80%, down if < 40%
   - Prevents OOM errors

4. **Response Time** (Tertiary)
   - Threshold: Scale up if > 200ms average
   - Indicates system stress

5. **Error Rate** (Tertiary)
   - Threshold: Scale up if > 1% errors
   - Indicates overload

---

## 🎯 **Recommended Auto-Scaling Strategy**

### **For High Traffic (Webhooks):**

```typescript
// Scale based on queue depth (primary)
if (queueDepth > 5000) {
  scaleUp(Math.ceil(queueDepth / 2000)); // 1 instance per 2000 webhooks
}

if (queueDepth < 500 && instances > 3) {
  scaleDown(1); // Remove 1 instance at a time
}

// Scale based on processing lag (secondary)
const processingLag = queueDepth / processingRate; // seconds
if (processingLag > 60) { // More than 1 minute lag
  scaleUp(2); // Add 2 instances immediately
}
```

### **For API Requests:**

```typescript
// Scale based on CPU (primary)
if (avgCpu > 70%) {
  scaleUp(1);
}

if (avgCpu < 30% && instances > 3) {
  scaleDown(1);
}
```

---

## 🚀 **Implementation Priority**

### **Priority 1: Queue Depth Monitoring** 🔴 Critical

**File:** `apps/api/src/health.controller.ts`

```typescript
@Get('webhooks/metrics')
async getWebhookMetrics() {
  const metrics = await this.webhookQueue.getMetrics();
  const queueDepth = metrics.waiting + metrics.active;
  
  return {
    queueDepth,
    waiting: metrics.waiting,
    active: metrics.active,
    processingRate: await this.calculateProcessingRate(),
    recommendedInstances: this.calculateRecommendedInstances(queueDepth),
  };
}

private calculateRecommendedInstances(queueDepth: number): number {
  const webhooksPerInstance = 2000; // Each instance can handle ~2000 queued
  const minInstances = 3;
  const maxInstances = 20;
  
  const recommended = Math.ceil(queueDepth / webhooksPerInstance);
  return Math.max(minInstances, Math.min(maxInstances, recommended));
}
```

---

### **Priority 2: Kubernetes HPA** 🟡 Important

If using Kubernetes, add HPA configuration.

**Benefits:**
- Automatic scaling
- No manual intervention
- Cost-efficient

---

### **Priority 3: Custom Auto-Scaler** 🟢 Nice to Have

If not using Kubernetes, implement custom auto-scaler service.

**Benefits:**
- Works with any infrastructure
- Customizable logic
- Full control

---

## 📈 **Scaling Capacity**

### **Current (3 Instances):**
- **Concurrent processing:** 300 webhooks (100 × 3)
- **Rate limit:** 1500 webhooks/second (500 × 3)
- **Queue capacity:** ~50,000 webhooks (before scaling)

### **With Auto-Scaling (3-20 Instances):**
- **Concurrent processing:** 300-2000 webhooks
- **Rate limit:** 1500-10,000 webhooks/second
- **Queue capacity:** Unlimited (scales automatically)

---

## ✅ **Auto-Scaling Checklist**

### **Infrastructure:**
- [ ] Stateless API instances ✅ (already done)
- [ ] Shared Redis queue ✅ (already done)
- [ ] Health checks ✅ (already done)
- [ ] Load balancer ✅ (already done)
- [ ] Metrics endpoint (queue depth) ⚠️ (needs implementation)

### **Configuration:**
- [ ] Kubernetes HPA config (if using K8s)
- [ ] Custom auto-scaler service (if not using K8s)
- [ ] Scaling thresholds defined
- [ ] Min/max instances set

### **Monitoring:**
- [ ] Queue depth metrics exposed
- [ ] CPU/memory metrics exposed
- [ ] Auto-scaling events logged
- [ ] Alerts for scaling failures

---

## 🎉 **Summary**

### **Current State:** ✅ **Auto-Scaling Ready**
- Architecture supports horizontal scaling
- Workers are stateless and independent
- Queue is shared and distributed

### **What's Needed:**
1. **Metrics endpoint** - Expose queue depth for auto-scaling
2. **Auto-scaling config** - Kubernetes HPA or custom service
3. **Monitoring** - Track scaling events

### **Result:**
- **Automatic scaling** based on traffic
- **Cost-efficient** (scale down when not needed)
- **Zero data loss** (scales up before queue overflows)
- **High availability** (always enough capacity)

---

## 📚 **Related Documentation**

- `docs/WEBHOOK-ZERO-DATA-LOSS.md` - Data loss prevention
- `docs/WEBHOOK-BEST-PRACTICES.md` - Best practices
- `k8s/` - Kubernetes configurations (if using K8s)

