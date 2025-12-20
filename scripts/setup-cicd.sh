#!/bin/bash

# Quick setup script for GitHub Actions CI/CD

set -e

echo "🚀 GitHub Actions CI/CD Setup"
echo "==============================="
echo ""

# Step 1: Generate SSH key
echo "📝 Step 1: Generate SSH Key"
if [ -f ~/.ssh/github-deploy ]; then
    echo "⚠️  SSH key already exists at ~/.ssh/github-deploy"
    read -p "Overwrite? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Using existing key..."
    else
        ssh-keygen -t ed25519 -f ~/.ssh/github-deploy -N ""
        echo "✅ New SSH key generated"
    fi
else
    ssh-keygen -t ed25519 -f ~/.ssh/github-deploy -N ""
    echo "✅ SSH key generated"
fi

echo ""
echo "==============================="
echo "📋 Step 2: Add Public Key to EC2"
echo "==============================="
echo ""
echo "Copy this public key:"
echo ""
cat ~/.ssh/github-deploy.pub
echo ""
echo "Then on your EC2 server, run:"
echo '  echo "YOUR_PUBLIC_KEY" >> ~/.ssh/authorized_keys'
echo '  chmod 600 ~/.ssh/authorized_keys'
echo ""
read -p "Press Enter when done..."

# Step 3: Test connection
echo ""
echo "==============================="
echo "🧪 Step 3: Test SSH Connection"
echo "==============================="
echo ""
read -p "Enter EC2 host (IP or domain): " EC2_HOST
read -p "Enter EC2 user (e.g., ec2-user): " EC2_USER

echo "Testing connection..."
if ssh -i ~/.ssh/github-deploy -o StrictHostKeyChecking=no $EC2_USER@$EC2_HOST "echo 'Connection successful!'" 2>/dev/null; then
    echo "✅ SSH connection works!"
else
    echo "❌ SSH connection failed. Check your public key setup."
    exit 1
fi

# Step 4: Get project path
echo ""
echo "==============================="
echo "📂 Step 4: Verify Project Path"
echo "==============================="
echo ""
read -p "Enter project path on EC2 (e.g., /home/ec2-user/Campaign): " PROJECT_PATH

echo "Verifying path exists..."
if ssh -i ~/.ssh/github-deploy $EC2_USER@$EC2_HOST "[ -d $PROJECT_PATH ]" 2>/dev/null; then
    echo "✅ Project path exists"
else
    echo "⚠️  Path doesn't exist. Make sure you've cloned the repo on EC2."
fi

# Step 5: Display GitHub secrets
echo ""
echo "==============================="
echo "🔐 Step 5: Add GitHub Secrets"
echo "==============================="
echo ""
echo "Go to: GitHub Repository → Settings → Secrets and variables → Actions"
echo ""
echo "Add these secrets:"
echo ""
echo "1. EC2_SSH_KEY"
echo "   Value: (run this command to copy)"
echo "   cat ~/.ssh/github-deploy | pbcopy  # Mac"
echo "   cat ~/.ssh/github-deploy | xclip -selection clipboard  # Linux"
echo ""
echo "2. EC2_HOST"
echo "   Value: $EC2_HOST"
echo ""
echo "3. EC2_USER"
echo "   Value: $EC2_USER"
echo ""
echo "4. PROJECT_PATH"
echo "   Value: $PROJECT_PATH"
echo ""
echo "==============================="
echo "✅ Setup Complete!"
echo "==============================="
echo ""
echo "Next steps:"
echo "1. Add the secrets to GitHub (see above)"
echo "2. Commit and push the workflow files:"
echo "   git add .github/workflows/"
echo "   git commit -m 'Add CI/CD workflows'"
echo "   git push origin main"
echo ""
echo "3. Watch your deployment in GitHub Actions!"
echo ""

