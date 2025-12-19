#!/bin/bash
# Complete Auto-Scaling Setup Script for AWS EKS
# Sets up: Metrics Server, PDB, KEDA, Cluster Autoscaler

set -e

CLUSTER_NAME=${CLUSTER_NAME:-viziqo-cluster}
NAMESPACE=${NAMESPACE:-default}
REGION=${REGION:-us-east-1}
AWS_ACCOUNT_ID=${AWS_ACCOUNT_ID:-""}

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "🚀 Setting up Auto-Scaling for AWS EKS"
echo "========================================"
echo "Cluster: ${CLUSTER_NAME}"
echo "Region: ${REGION}"
echo ""

# Check prerequisites
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}❌ kubectl not found. Please install kubectl.${NC}"
    exit 1
fi

if ! command -v aws &> /dev/null; then
    echo -e "${RED}❌ AWS CLI not found. Please install AWS CLI.${NC}"
    exit 1
fi

if ! command -v eksctl &> /dev/null; then
    echo -e "${YELLOW}⚠️  eksctl not found. Some steps will require manual setup.${NC}"
fi

# Check cluster connection
if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}❌ Not connected to Kubernetes cluster.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Connected to cluster${NC}"
echo ""

# 1. Install Metrics Server
echo "1️⃣ Installing Metrics Server..."
if kubectl get deployment metrics-server -n kube-system &> /dev/null; then
    echo -e "${GREEN}✅ Metrics Server already installed${NC}"
else
    echo "Installing Metrics Server..."
    kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
    
    # Patch for EKS
    echo "Patching Metrics Server for EKS..."
    kubectl patch deployment metrics-server -n kube-system --type='json' \
      -p='[{"op": "add", "path": "/spec/template/spec/containers/0/args/-", "value": "--kubelet-insecure-tls"}]' || true
    
    echo "Waiting for Metrics Server to be ready..."
    kubectl wait --for=condition=ready pod -l k8s-app=metrics-server -n kube-system --timeout=120s || true
    
    # Verify
    sleep 5
    if kubectl top nodes &> /dev/null; then
        echo -e "${GREEN}✅ Metrics Server installed and working${NC}"
    else
        echo -e "${YELLOW}⚠️  Metrics Server installed but not responding yet. It may take a few minutes.${NC}"
    fi
fi
echo ""

# 2. Deploy Pod Disruption Budget
echo "2️⃣ Deploying Pod Disruption Budget..."
if kubectl get pdb viziqo-api-pdb -n ${NAMESPACE} &> /dev/null; then
    echo -e "${GREEN}✅ PDB already exists${NC}"
else
    if [ -f "k8s/eks-pdb.yaml" ]; then
        kubectl apply -f k8s/eks-pdb.yaml
        echo -e "${GREEN}✅ PDB deployed${NC}"
    else
        echo -e "${RED}❌ k8s/eks-pdb.yaml not found${NC}"
    fi
fi
kubectl get pdb -n ${NAMESPACE}
echo ""

# 3. Install KEDA
echo "3️⃣ Installing KEDA..."
if kubectl get deployment keda-operator -n keda &> /dev/null; then
    echo -e "${GREEN}✅ KEDA already installed${NC}"
else
    echo "Installing KEDA..."
    kubectl apply -f https://github.com/kedacore/keda/releases/download/v2.12.0/keda-2.12.0.yaml
    
    echo "Waiting for KEDA to be ready..."
    kubectl wait --for=condition=ready pod -l app=keda-operator -n keda --timeout=120s || true
    echo -e "${GREEN}✅ KEDA installed${NC}"
fi

# Deploy KEDA ScaledObject
if kubectl get scaledobject viziqo-api-scaler -n ${NAMESPACE} &> /dev/null; then
    echo -e "${GREEN}✅ KEDA ScaledObject already exists${NC}"
else
    if [ -f "k8s/eks-keda.yaml" ]; then
        kubectl apply -f k8s/eks-keda.yaml
        echo -e "${GREEN}✅ KEDA ScaledObject deployed${NC}"
    else
        echo -e "${YELLOW}⚠️  k8s/eks-keda.yaml not found${NC}"
    fi
fi
kubectl get scaledobject -n ${NAMESPACE} 2>/dev/null || echo "No ScaledObjects found"
echo ""

# 4. Set up Cluster Autoscaler
echo "4️⃣ Setting up Cluster Autoscaler..."
if kubectl get deployment cluster-autoscaler -n kube-system &> /dev/null; then
    echo -e "${GREEN}✅ Cluster Autoscaler already installed${NC}"
else
    if [ -z "$AWS_ACCOUNT_ID" ]; then
        echo -e "${YELLOW}⚠️  AWS_ACCOUNT_ID not set. Skipping Cluster Autoscaler setup.${NC}"
        echo "   To set up manually, see: docs/deployment/AWS-EKS-AUTOSCALING-SETUP.md"
    else
        echo "Setting up Cluster Autoscaler..."
        
        # Create IAM policy
        if [ ! -f "cluster-autoscaler-policy.json" ]; then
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
            echo "Created cluster-autoscaler-policy.json"
        fi
        
        # Create IAM policy (if not exists)
        POLICY_ARN=$(aws iam list-policies --query "Policies[?PolicyName=='ClusterAutoscalerPolicy'].Arn" --output text 2>/dev/null || echo "")
        if [ -z "$POLICY_ARN" ]; then
            echo "Creating IAM policy..."
            POLICY_ARN=$(aws iam create-policy \
              --policy-name ClusterAutoscalerPolicy \
              --policy-document file://cluster-autoscaler-policy.json \
              --query 'Policy.Arn' --output text 2>/dev/null || echo "")
            echo "Policy ARN: ${POLICY_ARN}"
        else
            echo "Policy already exists: ${POLICY_ARN}"
        fi
        
        # Create IAM service account (if eksctl available)
        if command -v eksctl &> /dev/null; then
            echo "Creating IAM service account..."
            eksctl create iamserviceaccount \
              --name cluster-autoscaler \
              --namespace kube-system \
              --cluster ${CLUSTER_NAME} \
              --attach-policy-arn ${POLICY_ARN} \
              --override-existing-serviceaccounts \
              --approve || echo "Service account may already exist"
        else
            echo -e "${YELLOW}⚠️  eksctl not found. Please create IAM service account manually.${NC}"
        fi
        
        # Update cluster-autoscaler.yaml with cluster name and region
        if [ -f "k8s/eks-cluster-autoscaler.yaml" ]; then
            # Create a temporary file with updated values
            sed "s/viziqo-cluster/${CLUSTER_NAME}/g; s/us-east-1/${REGION}/g" \
              k8s/eks-cluster-autoscaler.yaml > /tmp/cluster-autoscaler-temp.yaml
            
            # Update service account annotation if eksctl was used
            if command -v eksctl &> /dev/null; then
                ROLE_ARN=$(aws iam get-role --role-name $(aws eks describe-cluster --name ${CLUSTER_NAME} --query 'cluster.roleArn' --output text | cut -d'/' -f2) --query 'Role.Arn' --output text 2>/dev/null || echo "")
                if [ ! -z "$ROLE_ARN" ]; then
                    sed -i "s|arn:aws:iam::YOUR_ACCOUNT_ID:role/ClusterAutoscalerRole|${ROLE_ARN}|g" /tmp/cluster-autoscaler-temp.yaml
                fi
            fi
            
            kubectl apply -f /tmp/cluster-autoscaler-temp.yaml
            echo -e "${GREEN}✅ Cluster Autoscaler deployed${NC}"
        else
            echo -e "${RED}❌ k8s/eks-cluster-autoscaler.yaml not found${NC}"
        fi
    fi
fi

# Verify Cluster Autoscaler
if kubectl get deployment cluster-autoscaler -n kube-system &> /dev/null; then
    echo "Checking Cluster Autoscaler logs..."
    kubectl logs deployment/cluster-autoscaler -n kube-system --tail=5 || true
fi
echo ""

# 5. Verify everything
echo "5️⃣ Verifying Auto-Scaling Setup..."
echo ""

echo "HPA Status:"
kubectl get hpa -n ${NAMESPACE} 2>/dev/null || echo "No HPA found"

echo ""
echo "KEDA Status:"
kubectl get scaledobject -n ${NAMESPACE} 2>/dev/null || echo "No ScaledObjects found"

echo ""
echo "PDB Status:"
kubectl get pdb -n ${NAMESPACE} 2>/dev/null || echo "No PDBs found"

echo ""
echo "Metrics Server Status:"
kubectl get deployment metrics-server -n kube-system 2>/dev/null || echo "Metrics Server not found"

echo ""
echo "Cluster Autoscaler Status:"
kubectl get deployment cluster-autoscaler -n kube-system 2>/dev/null || echo "Cluster Autoscaler not found"

echo ""
echo "Pod Status:"
kubectl get pods -l app=viziqo-api -n ${NAMESPACE} 2>/dev/null || echo "No API pods found"

echo ""
echo "Resource Usage:"
kubectl top pods -l app=viziqo-api -n ${NAMESPACE} 2>/dev/null || echo "Metrics not available yet"

echo ""
echo -e "${GREEN}✅ Auto-scaling setup complete!${NC}"
echo ""
echo "📊 Summary:"
echo "  - Metrics Server: $(kubectl get deployment metrics-server -n kube-system -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo 'N/A')/1"
echo "  - HPA: $(kubectl get hpa -n ${NAMESPACE} --no-headers 2>/dev/null | wc -l) configured"
echo "  - KEDA: $(kubectl get deployment keda-operator -n keda -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo 'N/A')/1"
echo "  - Cluster Autoscaler: $(kubectl get deployment cluster-autoscaler -n kube-system -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo 'N/A')/1"
echo "  - PDB: $(kubectl get pdb -n ${NAMESPACE} --no-headers 2>/dev/null | wc -l) configured"
echo ""
echo "🧪 Test auto-scaling:"
echo "  ./scripts/test-autoscaling.sh"

