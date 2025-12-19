# 🚀 AWS EKS Deployment Guide

**Complete guide for deploying VIZIQO on AWS Elastic Kubernetes Service (EKS)**

---

## 📋 **Prerequisites**

1. **AWS Account** with appropriate permissions
2. **AWS CLI** installed and configured
3. **kubectl** installed
4. **eksctl** or **Terraform** for EKS cluster creation
5. **Docker** for building images
6. **AWS ECR** repository for container images

---

## 🏗️ **Architecture Overview**

```
Internet
   ↓
AWS Application Load Balancer (ALB)
   ↓
EKS Cluster
   ├── API Pods (3-20, auto-scaled)
   ├── Redis (StatefulSet)
   ├── PostgreSQL (RDS or StatefulSet)
   └── Web Frontend (Optional)
```

---

## 📦 **Step 1: Create EKS Cluster**

### **Option A: Using eksctl (Recommended)**

```bash
# Install eksctl
# macOS: brew install eksctl
# Linux: https://github.com/weaveworks/eksctl

# Create cluster
eksctl create cluster \
  --name viziqo-cluster \
  --region us-east-1 \
  --nodegroup-name viziqo-workers \
  --node-type t3.medium \
  --nodes 3 \
  --nodes-min 3 \
  --nodes-max 10 \
  --managed \
  --with-oidc \
  --ssh-access

# Update kubeconfig
aws eks update-kubeconfig --name viziqo-cluster --region us-east-1
```

### **Option B: Using Terraform**

See: `infrastructure/terraform/eks/` (create if needed)

---

## 📦 **Step 2: Set Up AWS Services**

### **2.1 Create ECR Repository**

```bash
# Create ECR repository
aws ecr create-repository \
  --repository-name viziqo-api \
  --region us-east-1

# Get login token
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com
```

### **2.2 Create RDS PostgreSQL (Recommended)**

```bash
# Create RDS PostgreSQL instance
aws rds create-db-instance \
  --db-instance-identifier viziqo-postgres \
  --db-instance-class db.t3.medium \
  --engine postgres \
  --engine-version 16.1 \
  --master-username viziqo \
  --master-user-password YOUR_PASSWORD \
  --allocated-storage 100 \
  --storage-type gp3 \
  --vpc-security-group-ids sg-xxxxx \
  --db-subnet-group-name viziqo-subnet-group \
  --backup-retention-period 7 \
  --multi-az \
  --region us-east-1
```

**Or use AWS RDS Operator for Kubernetes:**
```bash
kubectl apply -f k8s/eks-rds.yaml
```

### **2.3 Create ElastiCache Redis (Recommended for Production)**

```bash
# Create ElastiCache Redis cluster
aws elasticache create-cache-cluster \
  --cache-cluster-id viziqo-redis \
  --cache-node-type cache.t3.medium \
  --engine redis \
  --num-cache-nodes 1 \
  --region us-east-1
```

**Or use in-cluster Redis (for development):**
```bash
kubectl apply -f k8s/eks-redis.yaml
```

---

## 🔐 **Step 3: Set Up Secrets**

### **Option A: Kubernetes Secrets (Simple)**

```bash
kubectl create secret generic viziqo-secrets \
  --from-literal=database-url='postgresql://user:pass@rds-endpoint:5432/viziqo' \
  --from-literal=redis-password='your-redis-password' \
  --from-literal=jwt-secret='your-jwt-secret' \
  --from-literal=sendgrid-api-key='your-sendgrid-key' \
  --from-literal=meta-access-token='your-meta-token' \
  --namespace=default
```

### **Option B: AWS Secrets Manager (Recommended for Production)**

```bash
# Store secrets in AWS Secrets Manager
aws secretsmanager create-secret \
  --name viziqo/production \
  --secret-string file://secrets.json \
  --region us-east-1

# Install External Secrets Operator
kubectl apply -f https://raw.githubusercontent.com/external-secrets/external-secrets/main/deploy/charts/external-secrets/templates/crds/crd-externalsecret.yaml

# Create ExternalSecret
kubectl apply -f k8s/eks-external-secrets.yaml
```

---

## 🐳 **Step 4: Build and Push Docker Images**

```bash
# Build API image
cd apps/api
docker build -t viziqo-api:latest .

# Tag for ECR
docker tag viziqo-api:latest YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-api:latest

# Push to ECR
docker push YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-api:latest

# Build Web image (if needed)
cd apps/web
docker build -t viziqo-web:latest .
docker tag viziqo-web:latest YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-web:latest
docker push YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-web:latest
```

---

## 🚀 **Step 5: Deploy to EKS**

### **5.1 Update Image in Deployment**

Edit `k8s/eks-deployment.yaml`:
```yaml
image: YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-api:latest
```

### **5.2 Deploy Redis (if using in-cluster)**

```bash
kubectl apply -f k8s/eks-redis.yaml
```

### **5.3 Deploy API**

```bash
kubectl apply -f k8s/eks-deployment.yaml
```

### **5.4 Verify Deployment**

```bash
# Check pods
kubectl get pods -l app=viziqo-api

# Check services
kubectl get svc

# Check HPA
kubectl get hpa

# View logs
kubectl logs -f deployment/viziqo-api
```

---

## 📊 **Step 6: Set Up Monitoring**

### **6.1 CloudWatch Container Insights**

```bash
# Enable Container Insights
aws eks update-cluster-config \
  --name viziqo-cluster \
  --logging '{"enable":["api","audit","authenticator","controllerManager","scheduler"]}' \
  --region us-east-1

# Install CloudWatch Agent
kubectl apply -f https://raw.githubusercontent.com/aws-samples/amazon-cloudwatch-container-insights/latest/k8s-deployment-manifest-templates/deployment-mode/daemonset/container-insights-monitoring/quickstart/cwagent-fluentd-quickstart.yaml
```

### **6.2 Prometheus + Grafana (Optional)**

```bash
# Install Prometheus Operator
kubectl create namespace monitoring
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install prometheus prometheus-community/kube-prometheus-stack -n monitoring
```

---

## 🔄 **Step 7: Set Up Auto-Scaling**

### **Quick Setup (Automated)**

```bash
# Run the setup script
chmod +x scripts/setup-eks-autoscaling.sh
export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
export CLUSTER_NAME=viziqo-cluster
export REGION=us-east-1
./scripts/setup-eks-autoscaling.sh
```

### **Manual Setup**

#### **7.1 Install Metrics Server (Required for HPA)**

```bash
# Install Metrics Server
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# Patch for EKS (disable TLS verification)
kubectl patch deployment metrics-server -n kube-system --type='json' \
  -p='[{"op": "add", "path": "/spec/template/spec/containers/0/args/-", "value": "--kubelet-insecure-tls"}]'

# Verify
kubectl wait --for=condition=ready pod -l k8s-app=metrics-server -n kube-system --timeout=120s
kubectl top nodes
```

#### **7.2 Deploy Pod Disruption Budget**

```bash
# Prevents all pods from being terminated during updates
kubectl apply -f k8s/eks-pdb.yaml

# Verify
kubectl get pdb viziqo-api-pdb
```

#### **7.3 Install KEDA (Recommended for Queue-Based Scaling)**

```bash
# Install KEDA
kubectl apply -f https://github.com/kedacore/keda/releases/download/v2.12.0/keda-2.12.0.yaml

# Deploy KEDA ScaledObject
kubectl apply -f k8s/eks-keda.yaml

# Verify
kubectl wait --for=condition=ready pod -l app=keda-operator -n keda --timeout=120s
kubectl get scaledobject viziqo-api-scaler
```

#### **7.4 Set Up Cluster Autoscaler**

```bash
# Create IAM policy
aws iam create-policy \
  --policy-name ClusterAutoscalerPolicy \
  --policy-document file://cluster-autoscaler-policy.json

# Create IAM service account (replace YOUR_ACCOUNT_ID)
eksctl create iamserviceaccount \
  --name cluster-autoscaler \
  --namespace kube-system \
  --cluster viziqo-cluster \
  --attach-policy-arn arn:aws:iam::YOUR_ACCOUNT_ID:policy/ClusterAutoscalerPolicy \
  --override-existing-serviceaccounts \
  --approve

# Tag node groups
aws eks update-nodegroup-config \
  --cluster-name viziqo-cluster \
  --nodegroup-name workers \
  --labels k8s.io/cluster-autoscaler/enabled=true,k8s.io/cluster-autoscaler/viziqo-cluster=owned

# Deploy Cluster Autoscaler
kubectl apply -f k8s/eks-cluster-autoscaler.yaml

# Verify
kubectl logs -f deployment/cluster-autoscaler -n kube-system
```

**What's Configured:**
- ✅ HPA: CPU/Memory-based scaling (3-20 replicas)
- ✅ KEDA: Queue-based scaling (recommended)
- ✅ PDB: Prevents downtime during updates
- ✅ Cluster Autoscaler: Auto-add/remove nodes

**Benefits:**
- Scales based on Redis queue depth
- More accurate for webhook processing
- Better resource utilization
- Automatic node scaling

---

## 🌐 **Step 8: Set Up Load Balancer**

### **Option A: AWS Network Load Balancer (NLB)**

Already configured in `k8s/eks-deployment.yaml`:
```yaml
annotations:
  service.beta.kubernetes.io/aws-load-balancer-type: "nlb"
```

### **Option B: AWS Application Load Balancer (ALB) with Ingress**

```bash
# Install AWS Load Balancer Controller
helm repo add eks https://aws.github.io/eks-charts
helm install aws-load-balancer-controller eks/aws-load-balancer-controller \
  -n kube-system \
  --set clusterName=viziqo-cluster

# Create Ingress
kubectl apply -f k8s/eks-ingress.yaml
```

---

## 🔒 **Step 9: Security Best Practices**

### **9.1 IAM Roles for Service Accounts (IRSA)**

```bash
# Create IAM role for API pods
eksctl create iamserviceaccount \
  --name viziqo-api-sa \
  --namespace default \
  --cluster viziqo-cluster \
  --attach-policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess \
  --attach-policy-arn arn:aws:iam::aws:policy/AmazonSESFullAccess \
  --override-existing-serviceaccounts \
  --approve
```

### **9.2 Network Policies**

```bash
kubectl apply -f k8s/eks-network-policies.yaml
```

### **9.3 Pod Security Standards**

```bash
kubectl label namespace default pod-security.kubernetes.io/enforce=restricted
```

---

## 📈 **Step 10: Set Up Auto-Scaling Alerts**

### **CloudWatch Alarms**

```bash
# Create alarm for high queue depth
aws cloudwatch put-metric-alarm \
  --alarm-name viziqo-queue-depth-high \
  --alarm-description "Alert when webhook queue depth is high" \
  --metric-name QueueDepth \
  --namespace VIZIQO \
  --statistic Average \
  --period 300 \
  --threshold 10000 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1
```

---

## 🧪 **Step 11: Testing**

### **11.1 Test Deployment**

```bash
# Get load balancer URL
kubectl get svc viziqo-api-service

# Test health endpoint
curl http://LOAD_BALANCER_URL/health

# Test webhook metrics
curl http://LOAD_BALANCER_URL/health/webhooks/metrics
```

### **11.2 Test Auto-Scaling**

```bash
# Generate load
kubectl run load-generator --image=busybox --rm -it --restart=Never -- \
  sh -c "while true; do curl http://viziqo-api-service/health; sleep 0.1; done"

# Watch HPA scale
kubectl get hpa -w

# Watch pods scale
kubectl get pods -l app=viziqo-api -w
```

---

## 📊 **Monitoring Dashboard**

### **Key Metrics to Monitor:**

1. **Queue Depth** - `/health/webhooks/metrics`
2. **Pod Count** - `kubectl get hpa`
3. **CPU/Memory** - CloudWatch Container Insights
4. **Request Rate** - ALB access logs
5. **Error Rate** - Application logs

---

## 🎯 **Production Checklist**

- [ ] EKS cluster created
- [ ] ECR repositories created
- [ ] RDS PostgreSQL created (or in-cluster)
- [ ] ElastiCache Redis created (or in-cluster)
- [ ] Secrets configured (AWS Secrets Manager)
- [ ] Docker images built and pushed
- [ ] Deployment applied
- [ ] HPA configured
- [ ] Load balancer configured
- [ ] Monitoring enabled
- [ ] Auto-scaling tested
- [ ] Backup strategy configured
- [ ] Disaster recovery plan documented

---

## 💰 **Cost Estimation**

### **Monthly Costs (Approximate):**

- **EKS Cluster:** $73/month (control plane)
- **Worker Nodes (3x t3.medium):** ~$90/month
- **RDS PostgreSQL (db.t3.medium):** ~$100/month
- **ElastiCache Redis (cache.t3.medium):** ~$50/month
- **Load Balancer:** ~$20/month
- **EBS Storage:** ~$10/month
- **Data Transfer:** Variable

**Total:** ~$350-400/month (base)
**With Auto-Scaling:** $350-800/month (depends on traffic)

---

## 🚨 **Troubleshooting**

### **Pods Not Starting:**
```bash
kubectl describe pod <pod-name>
kubectl logs <pod-name>
```

### **HPA Not Scaling:**
```bash
kubectl describe hpa viziqo-api-hpa
kubectl get --raw "/apis/metrics.k8s.io/v1beta1/namespaces/default/pods"
```

### **Queue Not Processing:**
```bash
# Check Redis connection
kubectl exec -it deployment/viziqo-api -- redis-cli -h viziqo-redis-service ping

# Check queue metrics
curl http://LOAD_BALANCER_URL/health/webhooks/metrics
```

---

## 📚 **Related Documentation**

- `k8s/eks-deployment.yaml` - Main deployment
- `k8s/eks-redis.yaml` - Redis configuration
- `k8s/eks-keda.yaml` - KEDA auto-scaling
- `docs/AUTO-SCALING-GUIDE.md` - Auto-scaling guide
- `docs/WEBHOOK-ZERO-DATA-LOSS.md` - Data loss prevention

---

## 🎉 **Next Steps**

1. **Set up CI/CD** - Automate deployments
2. **Configure backups** - RDS automated backups
3. **Set up monitoring** - CloudWatch dashboards
4. **Configure alerts** - SNS notifications
5. **Test disaster recovery** - Failover scenarios

---

**Your VIZIQO system is now ready for AWS EKS!** 🚀

