#!/bin/bash

# AWS EC2 Setup Script for VIZIQO
# Installs Docker, Docker Compose, and necessary tools
# Run this script on a fresh Amazon Linux 2023 EC2 instance

set -e

echo "🚀 Starting VIZIQO EC2 Setup..."

# Update system
echo "📦 Updating system packages..."
sudo yum update -y

# Install Docker
echo "🐳 Installing Docker..."
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ec2-user

# Install Docker Compose
echo "🐳 Installing Docker Compose..."
DOCKER_COMPOSE_VERSION=$(curl -s https://api.github.com/repos/docker/compose/releases/latest | grep 'tag_name' | cut -d\" -f4)
sudo curl -L "https://github.com/docker/compose/releases/download/${DOCKER_COMPOSE_VERSION}/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Install Docker Buildx (required for building images)
echo "🔨 Installing Docker Buildx..."
mkdir -p ~/.docker/cli-plugins
BUILDX_VERSION=$(curl -s https://api.github.com/repos/docker/buildx/releases/latest | grep 'tag_name' | cut -d'"' -f4 | sed 's/v//')
curl -SL "https://github.com/docker/buildx/releases/download/v${BUILDX_VERSION}/buildx-v${BUILDX_VERSION}.linux-amd64" -o ~/.docker/cli-plugins/docker-buildx
chmod +x ~/.docker/cli-plugins/docker-buildx

# Install Git
echo "📥 Installing Git..."
sudo yum install -y git

# Note: Node.js is NOT needed on host - it's in Dockerfile (node:24-alpine)
# Only install if you need to build/run commands outside Docker
# Uncomment below if needed:
# echo "📦 Installing Node.js 22 (optional - only if building outside Docker)..."
# curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
# sudo yum install -y nodejs

# Install useful tools
echo "🛠️ Installing additional tools..."
sudo yum install -y htop nano wget curl

# Verify installations
echo "✅ Verifying installations..."
echo "Docker version:"
docker --version || echo "⚠️ Docker not available yet (log out and back in)"
echo ""
echo "Docker Compose version:"
docker-compose --version || echo "⚠️ Docker Compose not available yet (log out and back in)"
echo ""
echo "Docker Buildx version:"
docker buildx version || echo "⚠️ Docker Buildx not available yet"
echo ""
echo "Git version:"
git --version
echo ""
echo "Note: Node.js is in Dockerfile, not needed on host"

echo ""
echo "✅ Setup complete!"
echo ""
echo "⚠️ IMPORTANT: Log out and log back in for Docker group changes to take effect:"
echo "   exit"
echo "   ssh -i your-key.pem ec2-user@YOUR_EC2_PUBLIC_IP"
echo ""
echo "📚 Next steps:"
echo "   1. Clone your repository: git clone https://github.com/your-username/viziqo.git"
echo "   2. Create .env.production file with your configuration"
echo "   3. Run: docker-compose -f docker-compose.prod.yml up -d --build"
echo ""
echo "📖 See docs/deployment/AWS-FREE-TIER-SETUP.md for complete guide"

