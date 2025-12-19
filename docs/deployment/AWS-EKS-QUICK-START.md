# 🚀 AWS EKS Quick Start Guide

**Get VIZIQO running on AWS EKS in 30 minutes**

> ⚠️ **For Beta Launch**: If you're just starting and want to minimize costs, consider using the **AWS Free Tier setup** first (EC2 + RDS) which is **completely free for 12+ months**. See [`AWS-FREE-TIER-SETUP.md`](./AWS-FREE-TIER-SETUP.md) for details.
> 
> **EKS costs ~$16-31/month** even with free tier credits. Use EKS when you have paying customers and need production-scale infrastructure.

---

## ⚡ **Quick Start (30 minutes)**

### **1. Create EKS Cluster (10 min)**

```bash
# Install eksctl
curl --silent --location "https://github.com/weaveworks/eksctl/releases/latest/download/eksctl_$(uname -s)_amd64.tar.gz" | tar xz -C /tmp
sudo mv /tmp/eksctl /usr/local/bin

# Create cluster
eksctl create cluster \
  --name viziqo-cluster \
  --region us-east-1 \
  --nodegroup-name workers \
  --node-type t3.medium \
  --nodes 3 \
  --nodes-min 3 \
  --nodes-max 10 \
  --managed

# Update kubeconfig
aws eks update-kubeconfig --name viziqo-cluster --region us-east-1
```

### **2. Create ECR Repository (2 min)**

```bash
# Create repository
aws ecr create-repository --repository-name viziqo-api --region us-east-1

# Get login
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com
```

### **3. Build and Push Image (5 min)**

```bash
# Build
cd apps/api
docker build -t viziqo-api:latest .

# Tag
docker tag viziqo-api:latest YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-api:latest

# Push
docker push YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-api:latest
```

### **4. Create Secrets (3 min)**

```bash
kubectl create secret generic viziqo-secrets \
  --from-literal=database-url='postgresql://user:pass@host:5432/viziqo' \
  --from-literal=redis-password='your-redis-password' \
  --from-literal=jwt-secret='your-jwt-secret' \
  --from-literal=sendgrid-api-key='your-sendgrid-key' \
  --from-literal=meta-access-token='your-meta-token'
```

### **5. Update Image in Deployment (2 min)**

Edit `k8s/eks-deployment.yaml`:
```yaml
image: YOUR_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/viziqo-api:latest
```

### **6. Deploy (5 min)**

```bash
# Deploy Redis (in-cluster)
kubectl apply -f k8s/eks-redis.yaml

# Deploy API
kubectl apply -f k8s/eks-deployment.yaml

# Wait for pods
kubectl wait --for=condition=ready pod -l app=viziqo-api --timeout=300s
```

### **7. Get Load Balancer URL (1 min)**

```bash
# Get NLB URL
kubectl get svc viziqo-api-service

# Test
curl http://LOAD_BALANCER_URL/health
```

### **8. Set Up Auto-Scaling Components (5 min)**

```bash
# 8.1 Install Metrics Server (required for HPA)
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# Patch for EKS (disable TLS verification)
kubectl patch deployment metrics-server -n kube-system --type='json' \
  -p='[{"op": "add", "path": "/spec/template/spec/containers/0/args/-", "value": "--kubelet-insecure-tls"}]'

# Wait for metrics server
kubectl wait --for=condition=ready pod -l k8s-app=metrics-server -n kube-system --timeout=60s

# Verify metrics server
kubectl top nodes

# 8.2 Deploy Pod Disruption Budget (prevents downtime during updates)
kubectl apply -f k8s/eks-pdb.yaml

# 8.3 Install KEDA (optional but recommended for queue-based scaling)
kubectl apply -f https://github.com/kedacore/keda/releases/download/v2.12.0/keda-2.12.0.yaml
kubectl apply -f k8s/eks-keda.yaml

# Wait for KEDA
kubectl wait --for=condition=ready pod -l app=keda-operator -n keda --timeout=60s
```

### **9. Set Up Cluster Autoscaler (10 min)**

```bash
# 9.1 Create IAM policy (save as cluster-autoscaler-policy.json first)
cat > cluster-autoscaler-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "autoscaling:DescribeAutoScalingGroups",
        "autoscaling:DescribeAutoScalingInstances",
        "autoscaling:DescribeLaunchConfigurations",
        "autoscaling:DescribeScalingActivities",
        "autoscaling:DescribeTags",
        "ec2:DescribeInstanceTypes",
        "ec2:DescribeLaunchTemplateVersions"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "autoscaling:SetDesiredCapacity",
        "autoscaling:TerminateInstanceInAutoScalingGroup",
        "ec2:DescribeImages",
        "ec2:GetInstanceTypesFromInstanceRequirements",
        "eks:DescribeNodegroup"
      ],
      "Resource": "*"
    }
  ]
}
EOF

# 9.2 Create IAM policy
aws iam create-policy \
  --policy-name ClusterAutoscalerPolicy \
  --policy-document file://cluster-autoscaler-policy.json

# 9.3 Create IAM role for service account (replace YOUR_ACCOUNT_ID)
eksctl create iamserviceaccount \
  --name cluster-autoscaler \
  --namespace kube-system \
  --cluster viziqo-cluster \
  --attach-policy-arn arn:aws:iam::YOUR_ACCOUNT_ID:policy/ClusterAutoscalerPolicy \
  --override-existing-serviceaccounts \
  --approve

# 9.4 Tag node groups (replace with your node group name)
aws eks update-nodegroup-config \
  --cluster-name viziqo-cluster \
  --nodegroup-name workers \
  --labels k8s.io/cluster-autoscaler/enabled=true,k8s.io/cluster-autoscaler/viziqo-cluster=owned

# 9.5 Deploy Cluster Autoscaler
# Update cluster name and region in k8s/eks-cluster-autoscaler.yaml first
kubectl apply -f k8s/eks-cluster-autoscaler.yaml

# Verify
kubectl logs -f deployment/cluster-autoscaler -n kube-system
```

### **10. Verify Auto-Scaling (2 min)**

```bash
# Check HPA
kubectl get hpa

# Check KEDA
kubectl get scaledobject

# Check PDB
kubectl get pdb

# Check metrics server
kubectl top pods -l app=viziqo-api

# Check queue metrics
SERVICE_URL=$(kubectl get svc viziqo-api-service -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
curl http://${SERVICE_URL}/health/webhooks/metrics
```

---

## ✅ **Done!**

Your VIZIQO API is now running on AWS EKS with:
- ✅ Auto-scaling (3-20 instances)
- ✅ Pod Disruption Budget (prevents downtime)
- ✅ Metrics Server (HPA support)
- ✅ Cluster Autoscaler (node scaling)
- ✅ KEDA (queue-based scaling)
- ✅ Load balancer
- ✅ Health checks
- ✅ Zero data loss configuration

---

## 📚 **Next Steps**

1. **Set up RDS PostgreSQL** (recommended for production)
2. **Set up ElastiCache Redis** (recommended for production)
3. **Configure monitoring** (CloudWatch Container Insights)
4. **Set up CI/CD** (GitHub Actions, GitLab CI, etc.)
5. **Test auto-scaling** - Run `scripts/test-autoscaling.sh`

See `docs/deployment/AWS-EKS-DEPLOYMENT.md` for detailed guide.
See `docs/deployment/AWS-EKS-AUTOSCALING-SETUP.md` for auto-scaling details.

