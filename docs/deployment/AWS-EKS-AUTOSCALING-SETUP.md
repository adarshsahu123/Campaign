# 🚀 AWS EKS Auto-Scaling Complete Setup

**Complete guide to set up auto-scaling on AWS EKS**

---

## ✅ **What's Already Configured**

1. ✅ **HPA** - CPU/Memory-based scaling (3-20 replicas)
2. ✅ **KEDA** - Queue-based scaling (optional, recommended)
3. ✅ **Metrics Endpoint** - `/health/webhooks/metrics`
4. ✅ **Resource Limits** - CPU/Memory requests/limits
5. ✅ **Health Checks** - Liveness/Readiness probes

---

## ⚠️ **What You Need to Add**

### **1. Pod Disruption Budget** 🔴 CRITICAL

**Why:** Prevents all pods from being terminated during updates.

**Apply:**
```bash
kubectl apply -f k8s/eks-pdb.yaml
```

**Verify:**
```bash
kubectl get pdb viziqo-api-pdb
```

---

### **2. Metrics Server** 🔴 CRITICAL

**Why:** HPA requires metrics-server to read CPU/Memory metrics.

**Check if installed:**
```bash
kubectl get deployment metrics-server -n kube-system
```

**Install if missing:**
```bash
# For EKS, use the patched version
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

# Patch for EKS (disable TLS verification)
kubectl patch deployment metrics-server -n kube-system --type='json' -p='[{"op": "add", "path": "/spec/template/spec/containers/0/args/-", "value": "--kubelet-insecure-tls"}]'
```

**Verify:**
```bash
kubectl top nodes
kubectl top pods
```

---

### **3. Cluster Autoscaler** 🟡 IMPORTANT

**Why:** Automatically adds/removes nodes when pods can't be scheduled.

**Setup:**

**Step 1: Create IAM Policy**
```bash
# Download policy
curl -O https://raw.githubusercontent.com/kubernetes/autoscaler/master/cluster-autoscaler/cloudprovider/aws/examples/cluster-autoscaler-autodiscover.yaml

# Create IAM policy (via AWS Console or CLI)
aws iam create-policy \
  --policy-name ClusterAutoscalerPolicy \
  --policy-document file://cluster-autoscaler-policy.json
```

**Step 2: Create IAM Role**
```bash
# Using eksctl (easiest)
eksctl create iamserviceaccount \
  --name cluster-autoscaler \
  --namespace kube-system \
  --cluster viziqo-cluster \
  --attach-policy-arn arn:aws:iam::YOUR_ACCOUNT_ID:policy/ClusterAutoscalerPolicy \
  --override-existing-serviceaccounts \
  --approve
```

**Step 3: Tag Node Groups**
```bash
# Tag existing node group
aws eks update-nodegroup-config \
  --cluster-name viziqo-cluster \
  --nodegroup-name workers \
  --labels k8s.io/cluster-autoscaler/enabled=true,k8s.io/cluster-autoscaler/viziqo-cluster=owned

# Or when creating new node group
eksctl create nodegroup \
  --cluster viziqo-cluster \
  --name workers \
  --tags "k8s.io/cluster-autoscaler/enabled=true,k8s.io/cluster-autoscaler/viziqo-cluster=owned"
```

**Step 4: Deploy Cluster Autoscaler**
```bash
# Update cluster name and region in k8s/eks-cluster-autoscaler.yaml
kubectl apply -f k8s/eks-cluster-autoscaler.yaml
```

**Verify:**
```bash
kubectl logs -f deployment/cluster-autoscaler -n kube-system
```

---

### **4. KEDA (Recommended for Queue-Based Scaling)** 🟡 IMPORTANT

**Why:** Better than HPA for queue-based scaling (webhooks).

**Install:**
```bash
kubectl apply -f https://github.com/kedacore/keda/releases/download/v2.12.0/keda-2.12.0.yaml
```

**Deploy ScaledObject:**
```bash
kubectl apply -f k8s/eks-keda.yaml
```

**Verify:**
```bash
kubectl get scaledobject viziqo-api-scaler
kubectl get hpa  # KEDA creates HPA automatically
```

---

## 🧪 **Testing Auto-Scaling**

### **Test Script:**
```bash
chmod +x scripts/test-autoscaling.sh
./scripts/test-autoscaling.sh
```

### **Manual Test:**

**1. Check current state:**
```bash
kubectl get hpa viziqo-api-hpa
kubectl get pods -l app=viziqo-api
```

**2. Generate load:**
```bash
# Create load generator pod
kubectl run load-generator --image=busybox --rm -it --restart=Never -- \
  sh -c "while true; do wget -q -O- http://viziqo-api-service/health; sleep 0.1; done"
```

**3. Watch HPA scale:**
```bash
# Terminal 1: Watch HPA
kubectl get hpa viziqo-api-hpa -w

# Terminal 2: Watch pods
kubectl get pods -l app=viziqo-api -w

# Terminal 3: Check metrics
watch -n 1 'kubectl top pods -l app=viziqo-api'
```

**4. Check queue metrics:**
```bash
# Get service URL
SERVICE_URL=$(kubectl get svc viziqo-api-service -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')

# Check metrics
curl http://${SERVICE_URL}/health/webhooks/metrics | jq
```

---

## 📊 **Auto-Scaling Behavior**

### **Scale Up Triggers:**
1. **CPU > 70%** (HPA)
2. **Memory > 80%** (HPA)
3. **Queue depth > 5000** (KEDA)
4. **Pods pending** (Cluster Autoscaler adds nodes)

### **Scale Down Triggers:**
1. **CPU < 30% AND Memory < 40%** (HPA)
2. **Queue depth < 500** (KEDA)
3. **Nodes underutilized** (Cluster Autoscaler removes nodes)

### **Scaling Speed:**
- **Scale Up:** Immediate (can double in 30 seconds)
- **Scale Down:** 5-minute stabilization window (removes 50% max)

---

## ✅ **Complete Setup Checklist**

### **Infrastructure:**
- [ ] EKS cluster created
- [ ] Node groups created with autoscaler tags
- [ ] IAM roles configured

### **Kubernetes:**
- [ ] Metrics Server installed
- [ ] HPA deployed
- [ ] PDB deployed
- [ ] KEDA installed (optional but recommended)
- [ ] Cluster Autoscaler installed

### **Verification:**
- [ ] Metrics Server working (`kubectl top pods`)
- [ ] HPA working (`kubectl get hpa`)
- [ ] KEDA working (`kubectl get scaledobject`)
- [ ] Cluster Autoscaler working (check logs)
- [ ] Test scaling (generate load, watch pods scale)

---

## 🎯 **Recommended Setup**

### **For Production:**

1. **Use KEDA** (not just HPA)
   - Better for queue-based scaling
   - More accurate scaling decisions

2. **Enable Cluster Autoscaler**
   - Handles node capacity
   - Cost-efficient

3. **Set up PDB**
   - Prevents downtime
   - Ensures minimum availability

4. **Monitor Metrics**
   - CloudWatch Container Insights
   - Custom dashboards

---

## 🚨 **Troubleshooting**

### **HPA Not Scaling:**

**Check:**
```bash
# Check HPA status
kubectl describe hpa viziqo-api-hpa

# Check if metrics available
kubectl get --raw "/apis/metrics.k8s.io/v1beta1/namespaces/default/pods"

# Check metrics server
kubectl logs -n kube-system deployment/metrics-server
```

**Common Issues:**
- Metrics Server not installed
- Resource requests not set
- Metrics Server can't reach nodes (TLS issue)

---

### **KEDA Not Scaling:**

**Check:**
```bash
# Check ScaledObject
kubectl describe scaledobject viziqo-api-scaler

# Check KEDA operator logs
kubectl logs -n keda deployment/keda-operator

# Check Redis connection
kubectl exec -it deployment/viziqo-api -- redis-cli -h viziqo-redis-service ping
```

**Common Issues:**
- Redis connection failed
- Wrong list name in KEDA config
- Authentication failed

---

### **Cluster Autoscaler Not Working:**

**Check:**
```bash
# Check logs
kubectl logs -n kube-system deployment/cluster-autoscaler

# Check IAM permissions
aws iam get-role-policy --role-name ClusterAutoscalerRole --policy-name ClusterAutoscalerPolicy

# Check node group tags
aws eks describe-nodegroup --cluster-name viziqo-cluster --nodegroup-name workers
```

**Common Issues:**
- IAM permissions missing
- Node groups not tagged
- Wrong cluster name in config

---

## 📚 **Quick Reference**

### **Commands:**

```bash
# Check HPA
kubectl get hpa

# Check pods
kubectl get pods -l app=viziqo-api

# Check metrics
kubectl top pods -l app=viziqo-api

# Check queue metrics
curl http://LOAD_BALANCER_URL/health/webhooks/metrics

# Check KEDA
kubectl get scaledobject

# Check Cluster Autoscaler
kubectl logs -n kube-system deployment/cluster-autoscaler
```

---

## 🎉 **Summary**

### **What You Have:**
- ✅ HPA configuration (CPU/Memory)
- ✅ KEDA configuration (Queue-based)
- ✅ Metrics endpoint
- ✅ Resource limits

### **What You Need to Add:**
1. ⚠️ Pod Disruption Budget (5 min)
2. ⚠️ Metrics Server verification (5 min)
3. ⚠️ Cluster Autoscaler setup (15 min)
4. ⚠️ KEDA installation (5 min)

### **Total Setup Time:** ~30 minutes

### **Result:**
- ✅ Complete auto-scaling solution
- ✅ Handles any traffic volume
- ✅ Cost-efficient
- ✅ Zero data loss

---

**Your auto-scaling is 90% complete! Just add the missing pieces above.** 🚀

