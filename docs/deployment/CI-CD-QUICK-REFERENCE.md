# CI/CD Quick Reference

## 🚀 Quick Setup (3 Steps)

### 1️⃣ Run Setup Script

**Windows:**
```powershell
.\scripts\setup-cicd.ps1
```

**Linux/Mac:**
```bash
chmod +x scripts/setup-cicd.sh
./scripts/setup-cicd.sh
```

### 2️⃣ Add Secrets to GitHub

Go to: **GitHub Repo → Settings → Secrets and variables → Actions → New secret**

Add 4 secrets (script will tell you the values):
- `EC2_SSH_KEY`
- `EC2_HOST`
- `EC2_USER`
- `PROJECT_PATH`

### 3️⃣ Push and Deploy

```bash
git add .
git commit -m "Add CI/CD"
git push origin main
```

✅ **Done!** Watch deployment at: **GitHub → Actions**

---

## 📝 Manual Setup

### Generate SSH Key
```bash
ssh-keygen -t ed25519 -f ~/.ssh/github-deploy -N ""
```

### Add to EC2
```bash
# Copy public key
cat ~/.ssh/github-deploy.pub

# On EC2
echo "YOUR_PUBLIC_KEY" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

### Test Connection
```bash
ssh -i ~/.ssh/github-deploy ec2-user@your-ec2-ip
```

---

## 🎯 How It Works

```
Push to main
    ↓
GitHub Actions Triggers
    ↓
SSH to EC2
    ↓
git pull
    ↓
docker-compose build
    ↓
docker-compose up -d
    ↓
Health Check
    ↓
✅ Done!
```

---

## 📊 Monitor Deployments

### View in GitHub
- Go to **Actions** tab
- See all deployment runs
- Click for detailed logs

### View on Server
```bash
# SSH to server
ssh -i ~/.ssh/github-deploy ec2-user@your-ec2-ip

# Check status
cd /path/to/Campaign
docker-compose -f docker-compose.free-prod.yml ps

# View logs
docker-compose -f docker-compose.free-prod.yml logs -f api

# Check health
curl http://localhost:4000/health/live
```

---

## 🔄 Workflows

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| `test.yml` | Push/PR to main | Run tests & linting |
| `deploy-production.yml` | Push to main | Deploy to production |
| `deploy-staging.yml` | Push to develop | Deploy to staging |

---

## 🐛 Troubleshooting

### ❌ "Permission denied (publickey)"
```bash
# Check authorized_keys on EC2
cat ~/.ssh/authorized_keys

# Fix permissions
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

### ❌ Build out of memory
```bash
# Add swap on EC2
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

### ❌ Deployment failed
- Check **GitHub Actions** logs
- SSH to server and check `docker-compose logs`
- Verify `.env.production` exists on EC2

---

## 🎯 Quick Commands

### Trigger Manual Deployment
**GitHub → Actions → Deploy to Production → Run workflow**

### Rollback
```bash
# On EC2
cd /path/to/Campaign
git reset --hard PREVIOUS_COMMIT_HASH
docker-compose -f docker-compose.free-prod.yml build --no-cache api
docker-compose -f docker-compose.free-prod.yml up -d
```

### View Recent Deployments
```bash
# On EC2
cd /path/to/Campaign
git log --oneline -10
```

---

## ✅ Deployment Checklist

Before first deploy:
- [ ] SSH key generated
- [ ] Public key on EC2
- [ ] GitHub secrets added
- [ ] `.env.production` on EC2
- [ ] Test SSH connection works

After deploy:
- [ ] GitHub Actions shows ✅
- [ ] Containers running: `docker-compose ps`
- [ ] API healthy: `curl http://localhost:4000/health/live`
- [ ] Logs look good: `docker-compose logs api`

---

## 📚 Full Documentation

See `docs/deployment/CI-CD-SETUP.md` for complete guide.

---

**Need help?** Open an issue on GitHub!

