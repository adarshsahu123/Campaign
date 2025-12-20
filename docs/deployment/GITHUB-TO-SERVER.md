# Deploy from GitHub to AWS EC2

This guide shows how to deploy VIZIQO directly from GitHub to your AWS EC2 server.

## 🎯 Overview

1. **Push code to GitHub**
2. **Pull on server**
3. **Build with Docker** (optimized for t3.micro)
4. **Run containers**

## ⚡ Quick Deployment

### On Your Local Machine (Windows):

```bash
# Commit your changes
git add .
git commit -m "Your changes"
git push origin main
```

### On Your EC2 Server:

```bash
# Navigate to project
cd /path/to/Campaign

# Pull latest code
git pull origin main

# Stop existing containers
docker-compose -f docker-compose.free-prod.yml down

# Build with optimized settings (handles t3.micro's 1GB RAM)
docker-compose -f docker-compose.free-prod.yml build --no-cache api

# Start all services
docker-compose -f docker-compose.free-prod.yml up -d

# Check logs
docker-compose -f docker-compose.free-prod.yml logs -f api
```

## 🚀 One-Command Deployment Script

Create this script on your EC2 server:

```bash
#!/bin/bash
# deploy.sh

set -e

echo "🚀 Deploying from GitHub..."

# Pull latest code
echo "📥 Pulling from GitHub..."
git pull origin main

# Stop containers
echo "⏹️  Stopping containers..."
docker-compose -f docker-compose.free-prod.yml down

# Clean up to free memory
echo "🧹 Cleaning up..."
docker system prune -f

# Build images
echo "🏗️  Building images..."
docker-compose -f docker-compose.free-prod.yml build --no-cache api

# Start services
echo "▶️  Starting services..."
docker-compose -f docker-compose.free-prod.yml up -d

# Show status
echo "✅ Deployment complete!"
docker-compose -f docker-compose.free-prod.yml ps

# Show recent logs
echo "📊 Recent logs:"
docker-compose -f docker-compose.free-prod.yml logs --tail=50 api
```

Make it executable:
```bash
chmod +x deploy.sh
```

Then deploy with:
```bash
./deploy.sh
```

## 🔧 Optimizations for t3.micro (1GB RAM)

The Dockerfile is optimized for low memory:

1. **Node.js heap limit**: 512MB (prevents out-of-memory)
2. **Hoisted node_modules**: Uses `.npmrc` with `node-linker=hoisted`
3. **Multi-stage build**: Only production dependencies in final image
4. **Build cache**: pnpm store is cached for faster rebuilds

## ⏱️ Expected Build Times

| Stage | Time |
|-------|------|
| Pulling from GitHub | 10-30 seconds |
| Installing dependencies | 2-3 minutes |
| Generating Prisma client | 30 seconds |
| Building TypeScript | 1-2 minutes |
| Creating production image | 30 seconds |
| **Total** | **4-6 minutes** |

Much better than 10+ minutes with the old approach!

## 🐛 Troubleshooting

### Out of Memory Error

If you still get memory errors:

**Option 1: Add Swap Memory (Free)**
```bash
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

**Option 2: Reduce Heap Size**
Edit `apps/api/Dockerfile`, change:
```dockerfile
ENV NODE_OPTIONS="--max-old-space-size=512"
# to
ENV NODE_OPTIONS="--max-old-space-size=384"
```

**Option 3: Build Without Cache**
```bash
docker-compose -f docker-compose.free-prod.yml build --no-cache --memory=1g api
```

### Container Won't Start - "Cannot find module"

This is fixed by:
1. `.npmrc` file with `node-linker=hoisted` ✅
2. Copying full workspace structure ✅
3. Copying `node_modules` from builder ✅

If you still see this, check:
```bash
# On server, check if .npmrc exists
cat .npmrc

# Should show:
# node-linker=hoisted
```

### Build is Slow

Speed improvements:
1. Use build cache (don't always use `--no-cache`)
2. Add swap memory (see above)
3. Close other processes during build

```bash
# First time (slow, builds cache)
docker-compose -f docker-compose.free-prod.yml build

# Subsequent builds (faster, uses cache)
docker-compose -f docker-compose.free-prod.yml build api
```

## 📋 Pre-Deployment Checklist

Before pushing to GitHub:

- [ ] `.npmrc` file exists with `node-linker=hoisted`
- [ ] `.env.production` is configured on server (not in GitHub)
- [ ] All tests pass locally
- [ ] TypeScript compiles without errors: `pnpm --filter @viziqo/api build`

On server before deploying:

- [ ] `.env.production` exists with all required variables
- [ ] PostgreSQL is running: `docker-compose ps postgres`
- [ ] Enough disk space: `df -h` (need ~2GB free)
- [ ] Optional: Swap enabled if you have memory issues

## 🔄 Continuous Deployment

For automatic deployment on push, see `docs/deployment/CI-CD-SETUP.md` for:
- GitHub Actions
- Deployment webhooks
- Automated testing

## 📊 Monitoring

After deployment, monitor:

```bash
# Logs
docker-compose -f docker-compose.free-prod.yml logs -f api

# Container status
docker-compose -f docker-compose.free-prod.yml ps

# Memory usage
docker stats

# API health
curl http://localhost:4000/health/live
```

## 🎉 Success!

Once deployed, your API is available at:
- **Internal**: `http://localhost:4000`
- **External**: `http://your-ec2-ip:4000`

Don't forget to configure your security group to allow port 4000!

