#!/bin/bash
# Verify Metrics Server Installation and Functionality

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "🔍 Verifying Metrics Server"
echo "============================"
echo ""

# Check if metrics-server exists
if ! kubectl get deployment metrics-server -n kube-system &> /dev/null; then
    echo -e "${RED}❌ Metrics Server not found${NC}"
    echo ""
    echo "Install with:"
    echo "  kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml"
    echo "  kubectl patch deployment metrics-server -n kube-system --type='json' -p='[{\"op\": \"add\", \"path\": \"/spec/template/spec/containers/0/args/-\", \"value\": \"--kubelet-insecure-tls\"}]'"
    exit 1
fi

echo -e "${GREEN}✅ Metrics Server deployment found${NC}"

# Check if metrics-server is ready
READY=$(kubectl get deployment metrics-server -n kube-system -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo "0")
if [ "$READY" != "1" ]; then
    echo -e "${YELLOW}⚠️  Metrics Server not ready (${READY}/1 replicas)${NC}"
    echo "Waiting for Metrics Server to be ready..."
    kubectl wait --for=condition=ready pod -l k8s-app=metrics-server -n kube-system --timeout=120s || {
        echo -e "${RED}❌ Metrics Server failed to become ready${NC}"
        echo "Check logs:"
        echo "  kubectl logs -n kube-system -l k8s-app=metrics-server"
        exit 1
    }
fi

echo -e "${GREEN}✅ Metrics Server is ready${NC}"

# Check if metrics API is accessible
echo ""
echo "Testing Metrics API..."
if kubectl top nodes &> /dev/null; then
    echo -e "${GREEN}✅ Metrics API is working${NC}"
    echo ""
    echo "Node Metrics:"
    kubectl top nodes
else
    echo -e "${RED}❌ Metrics API not responding${NC}"
    echo ""
    echo "Troubleshooting:"
    echo "1. Check Metrics Server logs:"
    echo "   kubectl logs -n kube-system -l k8s-app=metrics-server"
    echo ""
    echo "2. Check if TLS verification is disabled (required for EKS):"
    echo "   kubectl get deployment metrics-server -n kube-system -o yaml | grep kubelet-insecure-tls"
    echo ""
    echo "3. If missing, patch deployment:"
    echo "   kubectl patch deployment metrics-server -n kube-system --type='json' -p='[{\"op\": \"add\", \"path\": \"/spec/template/spec/containers/0/args/-\", \"value\": \"--kubelet-insecure-tls\"}]'"
    exit 1
fi

# Check pod metrics
echo ""
echo "Pod Metrics:"
if kubectl top pods -A --no-headers 2>/dev/null | head -5; then
    echo -e "${GREEN}✅ Pod metrics are available${NC}"
else
    echo -e "${YELLOW}⚠️  No pod metrics available yet (may take a few minutes)${NC}"
fi

# Check HPA can access metrics
echo ""
echo "Testing HPA metrics access..."
if kubectl get --raw "/apis/metrics.k8s.io/v1beta1/namespaces/default/pods" &> /dev/null; then
    echo -e "${GREEN}✅ HPA can access metrics${NC}"
else
    echo -e "${YELLOW}⚠️  HPA metrics endpoint not accessible${NC}"
fi

echo ""
echo -e "${GREEN}✅ Metrics Server verification complete!${NC}"
echo ""
echo "HPA should now be able to scale based on CPU/Memory metrics."

