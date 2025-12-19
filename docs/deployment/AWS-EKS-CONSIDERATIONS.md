# 🎯 AWS EKS Specific Considerations

**Important considerations for deploying VIZIQO on AWS EKS**

---

## 🔐 **Security**

### **1. IAM Roles for Service Accounts (IRSA)**

**Why:** API pods need AWS permissions (S3, SES, etc.)

**Setup:**
```bash
# Enable OIDC provider
eksctl utils associate-iam-oidc-provider \
  --cluster viziqo-cluster \
  --approve

# Create IAM role for API service account
eksctl create iamserviceaccount \
  --name viziqo-api-sa \
  --namespace default \
  --cluster viziqo-cluster \
  --attach-policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess \
  --attach-policy-arn arn:aws:iam::aws:policy/AmazonSESFullAccess \
  --override-existing-serviceaccounts \
  --approve
```

**Update Deployment:**
```yaml
spec:
  serviceAccountName: viziqo-api-sa
  # ... rest of config
```

---

### **2. Secrets Management**

**Option A: AWS Secrets Manager (Recommended)**
- ✅ Centralized secret management
- ✅ Automatic rotation
- ✅ Audit logging
- ✅ Integration with External Secrets Operator

**Option B: Kubernetes Secrets**
- ⚠️ Base64 encoded (not encrypted by default)
- ⚠️ Stored in etcd
- ✅ Simple for development

**Recommendation:** Use AWS Secrets Manager for production.

---

### **3. Network Security**

**Network Policies:**
- ✅ Restrict pod-to-pod communication
- ✅ Only allow necessary ports
- ✅ Deny by default

**Security Groups:**
- ✅ Restrict RDS access to EKS nodes only
- ✅ Restrict ElastiCache to EKS nodes only
- ✅ Use VPC endpoints for AWS services

---

## 💾 **Storage**

### **1. RDS PostgreSQL (Recommended)**

**Why:**
- ✅ Managed service (backups, patches, HA)
- ✅ Multi-AZ for high availability
- ✅ Automated backups
- ✅ Point-in-time recovery

**Configuration:**
```bash
aws rds create-db-instance \
  --db-instance-identifier viziqo-postgres \
  --db-instance-class db.t3.medium \
  --engine postgres \
  --engine-version 16.1 \
  --master-username viziqo \
  --master-user-password YOUR_PASSWORD \
  --allocated-storage 100 \
  --storage-type gp3 \
  --backup-retention-period 7 \
  --multi-az \
  --publicly-accessible false  # Important for security
```

**Connection:**
- Use RDS endpoint in `DATABASE_URL`
- Ensure security group allows EKS nodes

---

### **2. ElastiCache Redis (Recommended)**

**Why:**
- ✅ Managed service
- ✅ Automatic failover (with Multi-AZ)
- ✅ Backup and restore
- ✅ Better performance than in-cluster

**Configuration:**
```bash
aws elasticache create-cache-cluster \
  --cache-cluster-id viziqo-redis \
  --cache-node-type cache.t3.medium \
  --engine redis \
  --num-cache-nodes 1 \
  --snapshot-retention-limit 7
```

**Connection:**
- Use ElastiCache endpoint in `REDIS_HOST`
- Ensure security group allows EKS nodes

---

## 📊 **Monitoring**

### **1. CloudWatch Container Insights**

**Enable:**
```bash
aws eks update-cluster-config \
  --name viziqo-cluster \
  --logging '{"enable":["api","audit","authenticator","controllerManager","scheduler"]}' \
  --region us-east-1
```

**Metrics Available:**
- CPU/Memory per pod
- Network I/O
- Storage I/O
- Pod count

---

### **2. Custom Metrics for HPA**

**Option A: CloudWatch Metrics Adapter**
- Expose CloudWatch metrics to HPA
- Requires Prometheus Adapter setup

**Option B: KEDA (Recommended)**
- Easier setup
- Supports Redis queue depth directly
- Better for queue-based scaling

---

## 🔄 **Auto-Scaling**

### **1. Cluster Autoscaler**

**Install:**
```bash
# Add IAM policy for cluster autoscaler
eksctl create iamserviceaccount \
  --name cluster-autoscaler \
  --namespace kube-system \
  --cluster viziqo-cluster \
  --attach-policy-arn arn:aws:iam::aws:policy/AmazonEKSClusterAutoscalerPolicy \
  --override-existing-serviceaccounts \
  --approve

# Install Cluster Autoscaler
kubectl apply -f https://raw.githubusercontent.com/kubernetes/autoscaler/master/cluster-autoscaler/cloudprovider/aws/examples/cluster-autoscaler-autodiscover.yaml
```

**Benefits:**
- Automatically adds/removes nodes
- Works with HPA
- Cost-efficient

---

### **2. Pod Disruption Budget**

**Protect against voluntary disruptions:**
```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: viziqo-api-pdb
spec:
  minAvailable: 2  # Always keep at least 2 pods running
  selector:
    matchLabels:
      app: viziqo-api
```

---

## 🌐 **Load Balancing**

### **1. Network Load Balancer (NLB)**

**Current Configuration:**
- ✅ Fast (Layer 4)
- ✅ Low latency
- ✅ Good for high traffic

**Use Case:** Webhooks (high volume, low latency)

---

### **2. Application Load Balancer (ALB)**

**Better for:**
- ✅ SSL termination
- ✅ Path-based routing
- ✅ Host-based routing
- ✅ WAF integration

**Configuration:** See `k8s/eks-ingress.yaml`

---

## 💰 **Cost Optimization**

### **1. Spot Instances**

**Use Spot for:**
- Worker nodes (stateless)
- Development environments

**Configuration:**
```bash
eksctl create nodegroup \
  --cluster viziqo-cluster \
  --name spot-workers \
  --instance-types t3.medium,t3.large \
  --spot \
  --nodes 3 \
  --nodes-min 1 \
  --nodes-max 10
```

**Savings:** 50-90% cost reduction

---

### **2. Reserved Instances**

**For:**
- Control plane (always on)
- Production worker nodes

**Savings:** 30-50% cost reduction

---

### **3. Right-Sizing**

**Monitor:**
- CPU usage (target: 60-70%)
- Memory usage (target: 70-80%)
- Adjust instance types accordingly

---

## 🚨 **Disaster Recovery**

### **1. Multi-Region Setup**

**Architecture:**
```
Primary Region (us-east-1)
  ├── EKS Cluster
  ├── RDS (Multi-AZ)
  └── ElastiCache (Multi-AZ)

Secondary Region (us-west-2)
  ├── EKS Cluster (standby)
  └── RDS Read Replica
```

**Failover:**
- Route53 health checks
- Automatic DNS failover
- RDS cross-region replication

---

### **2. Backup Strategy**

**RDS:**
- ✅ Automated daily backups (7 days retention)
- ✅ Point-in-time recovery
- ✅ Cross-region snapshots

**Redis:**
- ✅ Daily snapshots (ElastiCache)
- ✅ Manual backups (in-cluster)

**Kubernetes:**
- ✅ Velero for cluster backups
- ✅ ConfigMap/Secret backups

---

## 📈 **Performance Optimization**

### **1. Node Groups**

**Separate Node Groups:**
- **API nodes:** CPU-optimized (c5, c6i)
- **Worker nodes:** Balanced (t3, m5)
- **Database nodes:** Memory-optimized (r5, r6i)

---

### **2. Pod Affinity**

**Co-locate related pods:**
```yaml
affinity:
  podAffinity:
    preferredDuringSchedulingIgnoredDuringExecution:
    - weight: 100
      podAffinityTerm:
        labelSelector:
          matchExpressions:
          - key: app
            operator: In
            values:
            - viziqo-api
        topologyKey: kubernetes.io/hostname
```

---

## 🔍 **Troubleshooting**

### **Common Issues:**

1. **Pods stuck in Pending:**
   - Check node capacity
   - Check resource requests/limits
   - Check node selectors

2. **HPA not scaling:**
   - Check metrics server
   - Check resource requests
   - Check HPA min/max

3. **High latency:**
   - Check node CPU/memory
   - Check network policies
   - Check load balancer health

---

## 📚 **AWS Services Integration**

### **Recommended AWS Services:**

1. **RDS PostgreSQL** - Database
2. **ElastiCache Redis** - Queue/Cache
3. **S3** - File storage
4. **SES** - Email sending
5. **CloudWatch** - Monitoring
6. **Secrets Manager** - Secrets
7. **Route53** - DNS
8. **ACM** - SSL certificates
9. **WAF** - Web application firewall
10. **GuardDuty** - Threat detection

---

## ✅ **Production Checklist**

- [ ] EKS cluster created with proper node groups
- [ ] RDS PostgreSQL configured (Multi-AZ)
- [ ] ElastiCache Redis configured
- [ ] Secrets in AWS Secrets Manager
- [ ] IAM roles for service accounts configured
- [ ] Network policies applied
- [ ] HPA configured and tested
- [ ] Cluster Autoscaler installed
- [ ] CloudWatch monitoring enabled
- [ ] Backup strategy configured
- [ ] Disaster recovery plan documented
- [ ] Cost optimization applied
- [ ] Security hardening completed

---

## 🎉 **Summary**

**AWS EKS provides:**
- ✅ Managed Kubernetes (no control plane management)
- ✅ Auto-scaling (HPA + Cluster Autoscaler)
- ✅ High availability (Multi-AZ)
- ✅ Integration with AWS services
- ✅ Cost optimization options
- ✅ Enterprise-grade security

**Your VIZIQO system is production-ready on AWS EKS!** 🚀

