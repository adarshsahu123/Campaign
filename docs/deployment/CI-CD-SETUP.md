# GitHub Actions CI/CD Setup Guide

Automate deployments to your AWS EC2 server with GitHub Actions.

## 🎯 Overview

When you push to `main` branch:
1. ✅ Tests run automatically
2. ✅ Build is validated
3. ✅ Code is deployed to your EC2 server
4. ✅ Health checks verify deployment

## 🚀 Quick Setup (5 minutes)

### Step 1: Generate SSH Key on Your Local Machine

```bash
# Generate a new SSH key pair (don't use passphrase)
ssh-keygen -t ed25519 -f ~/.ssh/github-deploy -N ""

# This creates:
# - ~/.ssh/github-deploy (private key - for GitHub)
# - ~/.ssh/github-deploy.pub (public key - for EC2)
```

### Step 2: Add Public Key to EC2 Server

```bash
# Copy the public key
cat ~/.ssh/github-deploy.pub

# SSH into your EC2 server
ssh -i your-ec2-key.pem ec2-user@your-ec2-ip

# On EC2: Add the public key to authorized_keys
echo "your-public-key-here" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys

# Test the connection (from your local machine)
ssh -i ~/.ssh/github-deploy ec2-user@your-ec2-ip
```

### Step 3: Add Secrets to GitHub

Go to your GitHub repository:
**Settings → Secrets and variables → Actions → New repository secret**

Add these secrets:

| Secret Name | Value | Example |
|-------------|-------|---------|
| `EC2_SSH_KEY` | Private key content | Copy from `~/.ssh/github-deploy` |
| `EC2_HOST` | EC2 public IP or domain | `54.123.45.67` or `api.yourdomain.com` |
| `EC2_USER` | SSH username | `ec2-user` or `ubuntu` |
| `PROJECT_PATH` | Path to project on EC2 | `/home/ec2-user/Campaign` |

#### How to Copy Private Key:

**Windows (PowerShell):**
```powershell
Get-Content ~\.ssh\github-deploy | clip
```

**Mac/Linux:**
```bash
cat ~/.ssh/github-deploy | pbcopy  # Mac
cat ~/.ssh/github-deploy | xclip -selection clipboard  # Linux
```

Then paste into GitHub secret field.

### Step 4: Commit and Push Workflows

```bash
git add .github/workflows/
git commit -m "Add CI/CD workflows"
git push origin main
```

## 🎉 That's It!

Your CI/CD is now active! Every push to `main` will:
1. Run tests and linting
2. Deploy to your EC2 server
3. Restart Docker containers
4. Verify health

## 📋 Workflow Files

### 1. `deploy-production.yml`
- **Trigger**: Push to `main` branch
- **Purpose**: Deploy to production server
- **Steps**:
  1. Checkout code
  2. SSH to EC2
  3. Pull latest code
  4. Build Docker images
  5. Restart containers
  6. Verify health

### 2. `deploy-staging.yml` (Optional)
- **Trigger**: Push to `develop` or `staging` branch
- **Purpose**: Deploy to staging server
- **Setup**: Add `STAGING_*` secrets same way

### 3. `test.yml`
- **Trigger**: Push or PR to `main`/`develop`
- **Purpose**: Run tests and validations
- **Checks**:
  - Linting
  - Type checking
  - Build validation
  - Unit tests (if available)

## 🔍 Monitoring Deployments

### View Workflow Runs

Go to: **Your GitHub Repo → Actions**

You'll see:
- ✅ Successful deployments
- ❌ Failed deployments
- ⏳ Running deployments

### View Logs

Click on any workflow run to see detailed logs:
- What commands ran
- Build output
- Docker logs
- Health check results

### Manual Deployment

Trigger deployment manually:
1. Go to **Actions**
2. Select **Deploy to Production**
3. Click **Run workflow**
4. Choose branch and click **Run**

## 🛠️ Advanced Configuration

### Deploy Only Specific Files Changed

Modify `.github/workflows/deploy-production.yml`:

```yaml
on:
  push:
    branches:
      - main
    paths:
      - 'apps/api/**'
      - 'packages/**'
      - 'docker-compose.free-prod.yml'
      - 'apps/api/Dockerfile'
```

### Slack Notifications

Add to the end of `deploy-production.yml`:

```yaml
      - name: Notify Slack
        if: always()
        uses: slackapi/slack-github-action@v1
        with:
          payload: |
            {
              "text": "Deployment ${{ job.status }}: ${{ github.repository }}"
            }
        env:
          SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}
```

### Email Notifications

GitHub automatically sends emails for failed workflows to repository admins.

### Deploy to Multiple Servers

Create separate workflow files:
- `deploy-production-us.yml` (US server)
- `deploy-production-eu.yml` (EU server)

Each with different secrets:
- `EC2_HOST_US` / `EC2_HOST_EU`
- `EC2_SSH_KEY_US` / `EC2_SSH_KEY_EU`

## 🔒 Security Best Practices

### ✅ DO:
- Use separate SSH keys for GitHub Actions
- Rotate keys periodically (every 90 days)
- Use least-privilege SSH user
- Store sensitive data in GitHub Secrets
- Review workflow logs for exposed secrets

### ❌ DON'T:
- Commit SSH keys to repository
- Use root user for deployments
- Share SSH keys between environments
- Log sensitive information

## 🐛 Troubleshooting

### ❌ "Permission denied (publickey)"

**Problem**: GitHub Actions can't SSH to EC2

**Solution**:
```bash
# On EC2, check authorized_keys
cat ~/.ssh/authorized_keys

# Check permissions
ls -la ~/.ssh/
# Should show: drwx------ (700) for .ssh/
#              -rw------- (600) for authorized_keys

# Fix permissions if needed
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

### ❌ "Host key verification failed"

**Problem**: SSH host key not trusted

**Solution**: The workflow includes `ssh-keyscan`, but if it fails:
```bash
# On your local machine
ssh-keyscan -H your-ec2-ip

# Add output to GitHub secret EC2_HOST_KEY
```

### ❌ Deployment succeeds but app doesn't work

**Problem**: Environment variables missing

**Solution**:
```bash
# On EC2, check .env.production exists
ls -la /path/to/Campaign/.env.production

# Verify it has all required variables
cat .env.production
```

### ❌ Build runs out of memory on EC2

**Problem**: t3.micro has only 1GB RAM

**Solution 1 - Add Swap** (Recommended):
```bash
# On EC2
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

**Solution 2 - Reduce Build Memory**:

Edit `apps/api/Dockerfile`:
```dockerfile
ENV NODE_OPTIONS="--max-old-space-size=384"
```

**Solution 3 - Build on GitHub, Deploy Binary**:

See `docs/deployment/BUILD-ON-GITHUB.md` for building in GitHub Actions.

## 📊 Monitoring & Logs

### View Deployment Status

```bash
# SSH to EC2
ssh -i ~/.ssh/github-deploy ec2-user@your-ec2-ip

# Check running containers
docker-compose -f /path/to/Campaign/docker-compose.free-prod.yml ps

# View logs
docker-compose -f /path/to/Campaign/docker-compose.free-prod.yml logs -f api

# Check health
curl http://localhost:4000/health/live
```

### Set Up Log Monitoring

Add to your server (optional):

```bash
# Install CloudWatch agent (free with AWS)
wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb
```

## 🔄 Rollback Failed Deployment

If deployment fails or causes issues:

```bash
# SSH to EC2
ssh -i ~/.ssh/github-deploy ec2-user@your-ec2-ip

# Go to project
cd /path/to/Campaign

# Revert to previous commit
git log --oneline -5  # See recent commits
git reset --hard <previous-commit-hash>

# Rebuild
docker-compose -f docker-compose.free-prod.yml build --no-cache api
docker-compose -f docker-compose.free-prod.yml up -d
```

Or create a rollback workflow:

```yaml
# .github/workflows/rollback.yml
name: Rollback Deployment

on:
  workflow_dispatch:
    inputs:
      commit:
        description: 'Commit hash to rollback to'
        required: true

jobs:
  rollback:
    runs-on: ubuntu-latest
    steps:
      # ... similar to deploy but with git reset
```

## 📚 Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [GitHub Secrets Documentation](https://docs.github.com/en/actions/security-guides/encrypted-secrets)
- [AWS EC2 SSH Access](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/AccessingInstancesLinux.html)

## ✅ Deployment Checklist

Before first deployment:

- [ ] SSH key generated
- [ ] Public key added to EC2 `authorized_keys`
- [ ] GitHub secrets configured:
  - [ ] `EC2_SSH_KEY`
  - [ ] `EC2_HOST`
  - [ ] `EC2_USER`
  - [ ] `PROJECT_PATH`
- [ ] `.env.production` exists on EC2
- [ ] Workflow files committed to `main`
- [ ] Test SSH connection manually
- [ ] Swap memory configured (optional but recommended)

After first deployment:

- [ ] Workflow runs successfully in GitHub Actions
- [ ] API responds on EC2: `curl http://localhost:4000/health/live`
- [ ] Containers are running: `docker-compose ps`
- [ ] Logs look healthy: `docker-compose logs api`

## 🎯 Next Steps

1. Set up staging environment (optional)
2. Add notification webhooks (Slack, Discord, etc.)
3. Configure automated backups
4. Set up monitoring dashboards
5. Add integration tests to CI pipeline

---

**Questions?** Check existing [GitHub Issues](../../issues) or create a new one!

