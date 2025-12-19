#!/bin/bash
# Auto-Scaling Test Script
# Tests HPA and KEDA auto-scaling behavior

set -e

CLUSTER_NAME=${CLUSTER_NAME:-viziqo-cluster}
NAMESPACE=${NAMESPACE:-default}
DEPLOYMENT_NAME=${DEPLOYMENT_NAME:-viziqo-api}

echo "🧪 Testing Auto-Scaling for VIZIQO"
echo "=================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}❌ kubectl not found. Please install kubectl.${NC}"
    exit 1
fi

# Check if connected to cluster
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}❌ Not connected to Kubernetes cluster.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Connected to cluster${NC}"
echo ""

# 1. Check Metrics Server
echo "1️⃣ Checking Metrics Server..."
if kubectl get deployment metrics-server -n kube-system &> /dev/null; then
    echo -e "${GREEN}✅ Metrics Server is installed${NC}"
else
    echo -e "${YELLOW}⚠️  Metrics Server not found. HPA requires metrics-server.${NC}"
    echo "   Install with: kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml"
fi
echo ""

# 2. Check HPA
echo "2️⃣ Checking HPA..."
if kubectl get hpa ${DEPLOYMENT_NAME}-hpa -n ${NAMESPACE} &> /dev/null; then
    echo -e "${GREEN}✅ HPA found${NC}"
    kubectl get hpa ${DEPLOYMENT_NAME}-hpa -n ${NAMESPACE}
else
    echo -e "${YELLOW}⚠️  HPA not found. Creating...${NC}"
    kubectl apply -f k8s/eks-deployment.yaml
fi
echo ""

# 3. Check KEDA (optional)
echo "3️⃣ Checking KEDA..."
if kubectl get deployment keda-operator -n keda &> /dev/null; then
    echo -e "${GREEN}✅ KEDA is installed${NC}"
    if kubectl get scaledobject viziqo-api-scaler -n ${NAMESPACE} &> /dev/null; then
        echo -e "${GREEN}✅ KEDA ScaledObject found${NC}"
        kubectl get scaledobject viziqo-api-scaler -n ${NAMESPACE}
    else
        echo -e "${YELLOW}⚠️  KEDA ScaledObject not found. Apply with: kubectl apply -f k8s/eks-keda.yaml${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  KEDA not installed (optional). Install with:${NC}"
    echo "   kubectl apply -f https://github.com/kedacore/keda/releases/download/v2.12.0/keda-2.12.0.yaml"
fi
echo ""

# 4. Check Pod Disruption Budget
echo "4️⃣ Checking Pod Disruption Budget..."
if kubectl get pdb viziqo-api-pdb -n ${NAMESPACE} &> /dev/null; then
    echo -e "${GREEN}✅ PDB found${NC}"
    kubectl get pdb viziqo-api-pdb -n ${NAMESPACE}
else
    echo -e "${YELLOW}⚠️  PDB not found. Creating...${NC}"
    kubectl apply -f k8s/eks-pdb.yaml
fi
echo ""

# 5. Check Current Pods
echo "5️⃣ Current Pod Status..."
kubectl get pods -l app=${DEPLOYMENT_NAME} -n ${NAMESPACE}
echo ""

# 6. Check Resource Usage
echo "6️⃣ Current Resource Usage..."
kubectl top pods -l app=${DEPLOYMENT_NAME} -n ${NAMESPACE} 2>/dev/null || echo "⚠️  Metrics not available (metrics-server may not be installed)"
echo ""

# 7. Check Queue Metrics
echo "7️⃣ Queue Metrics (from API)..."
SERVICE_URL=$(kubectl get svc ${DEPLOYMENT_NAME}-service -n ${NAMESPACE} -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || echo "")
if [ -z "$SERVICE_URL" ]; then
    echo "⚠️  Load balancer not ready. Port-forwarding to localhost:4000..."
    kubectl port-forward svc/${DEPLOYMENT_NAME}-service 4000:80 -n ${NAMESPACE} &
    PORT_FORWARD_PID=$!
    sleep 2
    SERVICE_URL="http://localhost:4000"
fi

curl -s ${SERVICE_URL}/health/webhooks/metrics | jq '.' || echo "⚠️  Could not fetch metrics"
echo ""

# 8. Test Scaling (Optional)
echo "8️⃣ Scaling Test (Optional)..."
read -p "Do you want to test scaling by generating load? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Generating load..."
    kubectl run load-generator --image=busybox --rm -i --restart=Never -- \
        sh -c "while true; do wget -q -O- http://${DEPLOYMENT_NAME}-service/health; sleep 0.1; done" &
    LOAD_PID=$!
    
    echo "Watching HPA for 60 seconds..."
    timeout 60 kubectl get hpa ${DEPLOYMENT_NAME}-hpa -n ${NAMESPACE} -w || true
    
    kill $LOAD_PID 2>/dev/null || true
    echo "Load test complete"
fi

# Cleanup
if [ ! -z "$PORT_FORWARD_PID" ]; then
    kill $PORT_FORWARD_PID 2>/dev/null || true
fi

echo ""
echo -e "${GREEN}✅ Auto-scaling test complete!${NC}"
echo ""
echo "📊 Summary:"
echo "  - HPA: $(kubectl get hpa ${DEPLOYMENT_NAME}-hpa -n ${NAMESPACE} -o jsonpath='{.status.currentReplicas}' 2>/dev/null || echo 'N/A') replicas"
echo "  - Pods: $(kubectl get pods -l app=${DEPLOYMENT_NAME} -n ${NAMESPACE} --no-headers | wc -l) running"
echo "  - Min: $(kubectl get hpa ${DEPLOYMENT_NAME}-hpa -n ${NAMESPACE} -o jsonpath='{.spec.minReplicas}' 2>/dev/null || echo 'N/A')"
echo "  - Max: $(kubectl get hpa ${DEPLOYMENT_NAME}-hpa -n ${NAMESPACE} -o jsonpath='{.spec.maxReplicas}' 2>/dev/null || echo 'N/A')"

