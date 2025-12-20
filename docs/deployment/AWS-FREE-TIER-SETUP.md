# 🆓 AWS Free Tier Setup Guide

**Deploy VIZIQO on AWS completely FREE for 12+ months**

This guide shows you how to deploy VIZIQO using AWS Free Tier services (EC2 + Docker PostgreSQL) at **$0/month** for beta launch.

> 💡 **Database Choice**: This guide uses **Docker PostgreSQL** (recommended for beta). See [`RDS-VS-DOCKER-POSTGRES.md`](./RDS-VS-DOCKER-POSTGRES.md) to compare with RDS.

---

## 📊 Cost Breakdown

### Free Tier (First 12 Months):
- **EC2 t3.micro**: 750 hours/month (24/7) - **$0/month**
- **Docker PostgreSQL**: Uses EC2 resources - **$0/month** ✅
- **EBS Storage**: 30GB free - **$0/month**
- **S3 Storage**: 5GB free - **$0/month**
- **Data Transfer**: 100GB out free - **$0/month**
- **CloudWatch**: 5GB logs/month free - **$0/month**

**Total: $0/month for 12 months**

### After Free Tier (Using $100 Credits):
- **EC2 t3.micro**: ~$7.50/month
- **Docker PostgreSQL**: Included in EC2 - **$0/month** ✅
- **EBS 30GB**: ~$2.40/month
- **Total**: ~$9.90/month

**$100 credits = ~10 months (300 days)**

**Total Coverage: ~22 months** (12 months free + 10 months on credits)

> 💡 **Why Docker PostgreSQL?** Simpler setup, $0/month, sufficient for beta. Migrate to RDS when you get customers.

---

## 🎯 Prerequisites

1. **AWS Account** with $100 free credits
2. **AWS CLI** installed and configured
3. **SSH key pair** for EC2 access
4. **Docker Compose** knowledge
5. **Basic AWS console** familiarity

---

## ⚡ Quick Setup Summary

**On EC2 instance, you need to create 2 files:**

1. **`.env.production`** - All environment variables (complete file)
2. **`.env`** - Only `REDIS_PASSWORD` (extract from .env.production)

**Commands:**
```bash
# 1. Create .env.production (complete file with all variables)
nano .env.production  # Paste all your environment variables

# 2. Create .env (only REDIS_PASSWORD)
grep '^REDIS_PASSWORD=' .env.production > .env

# 3. Deploy
docker-compose -f docker-compose.free-prod.yml down
docker-compose -f docker-compose.free-prod.yml up -d --build
```

**Why two files?**
- `.env.production` → Loaded into containers (all variables)
- `.env` → Used by Docker Compose for `${REDIS_PASSWORD}` substitution in YAML

---

## 🚀 Step-by-Step Setup

### **Step 1: Create EC2 Instance (10 min)**

#### 1.1 Launch EC2 Instance

1. Go to **EC2 Console** → **Launch Instance**
2. **Name**: `viziqo-api-beta`
3. **AMI**: Amazon Linux 2023 (free tier eligible)
4. **Instance Type**: `t3.micro` (⚠️ Must be t3.micro for free tier)
   - ⚠️ **Warning**: t3.micro has only 1GB RAM - Docker builds may cause OOM (Out of Memory)
   - **Solution**: Add swap space (see Step 3.4) or use `t3.small` (2GB RAM, ~$7.50/month)
5. **Key Pair**: Create new or use existing (download .pem file)
6. **Network Settings**:
   - Create new security group
   - Allow SSH (port 22) from your IP
   - Allow HTTP (port 80) from anywhere (0.0.0.0/0)
   - Allow HTTPS (port 443) from anywhere
   - Allow Custom TCP (port 4000) from anywhere (for API)
7. **Configure Storage**: 30GB gp3 (free tier)
8. **Launch Instance**

#### 1.2 Get Instance Details

```bash
# Note your instance:
# - Public IP: (e.g., 54.123.45.67)
# - Instance ID: (e.g., i-0123456789abcdef0)
# - Security Group ID: (e.g., sg-0123456789abcdef0)
```

---

### **Step 2: Configure Security Groups (5 min)**

#### 2.1 Update EC2 Security Group

1. Go to **EC2 Console** → **Security Groups**
2. Select your EC2 security group
3. **Inbound Rules** → **Edit**:
   - SSH (22) from your IP
   - HTTP (80) from anywhere (0.0.0.0/0)
   - HTTPS (443) from anywhere
   - Custom TCP (4000) from anywhere (API port)
   - Custom TCP (5432) from your IP only (PostgreSQL - optional, for debugging)

> 💡 **Note**: PostgreSQL runs inside Docker on EC2, so port 5432 is only needed if you want to connect from outside. For production, keep it restricted to your IP or remove the rule entirely.

---

### **Step 3: Setup EC2 Instance (15 min)**

#### 3.1 Connect to EC2

```bash
# SSH into your EC2 instance
ssh -i your-key.pem ec2-user@YOUR_EC2_PUBLIC_IP

# Example:
# ssh -i viziqo-key.pem ec2-user@54.123.45.67
```

#### 3.2 Install Docker and Docker Compose

```bash
# Update system
sudo yum update -y

# Install Docker
sudo yum install -y docker
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ec2-user

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Log out and back in for group changes
exit
# SSH back in
ssh -i your-key.pem ec2-user@YOUR_EC2_PUBLIC_IP

# Install Docker Buildx (required for building images)
mkdir -p ~/.docker/cli-plugins
# Get the latest buildx version
BUILDX_VERSION=$(curl -s https://api.github.com/repos/docker/buildx/releases/latest | grep 'tag_name' | cut -d'"' -f4 | sed 's/v//')
curl -SL "https://github.com/docker/buildx/releases/download/v${BUILDX_VERSION}/buildx-v${BUILDX_VERSION}.linux-amd64" -o ~/.docker/cli-plugins/docker-buildx
chmod +x ~/.docker/cli-plugins/docker-buildx
docker buildx version

# Verify installations
docker --version
docker-compose --version
docker buildx version
```

#### 3.3 Install Git

```bash
# Install Git (for cloning repository)
sudo yum install -y git

# Verify
git --version
```

**Note**: Node.js is **NOT needed on the EC2 host** - it's already included in the Dockerfile (`node:24-alpine` base image). All building and running happens inside Docker containers.

#### 3.4 Add Swap Space (IMPORTANT for t3.micro)

**⚠️ CRITICAL**: t3.micro has only 1GB RAM. Docker builds can cause Out of Memory (OOM) errors and hang the system. Add swap space:

```bash
# Create 2GB swap file
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Make swap permanent (survives reboot)
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Verify swap is active
free -h
# Should show swap with ~2GB
```

**Why this is needed:**
- Docker builds are memory-intensive
- t3.micro (1GB RAM) can run out of memory during builds
- Swap provides extra virtual memory to prevent system hangs

**Alternative**: Use `t3.small` (2GB RAM) instead - costs ~$7.50/month but more reliable for builds.

---

### **Step 4: Deploy Application (20 min)**

#### 4.1 Clone Repository

```bash
# Create app directory
mkdir -p ~/viziqo
cd ~/viziqo

# Clone your repository (replace with your actual repo URL)
git clone https://github.com/your-username/Campaign.git Campaign
cd Campaign

# Verify you're in the right directory (should see docker-compose.free-prod.yml)
ls -la docker-compose.free-prod.yml

# Or upload files using SCP from your local machine:
# scp -i your-key.pem -r /path/to/Campaign ec2-user@YOUR_EC2_PUBLIC_IP:~/viziqo/
```

#### 4.2 Use Docker Compose File

**Note**: Node.js is already included in the Dockerfile (`node:24-alpine` base image), so you don't need to install it on the EC2 host.

The project already includes `docker-compose.free-prod.yml` which sets up:
- ✅ PostgreSQL (Docker - $0/month)
- ✅ Redis
- ✅ API

No need to create a new file - just use the existing one!

#### 4.3 Create Environment Files

**Location**: Create both files at the **root** of your project (same directory as `docker-compose.free-prod.yml`)

```
Campaign/
├── .env.production          ← All environment variables (for containers)
├── .env                     ← Only REDIS_PASSWORD (for Docker Compose)
├── docker-compose.free-prod.yml
├── apps/
└── packages/
```

**Step 1: Create `.env.production` file** (complete environment variables)

```bash
cat > .env.production << 'EOF'
# Database (Docker PostgreSQL - runs on same EC2)
POSTGRES_PASSWORD=your-strong-postgres-password-here
DATABASE_URL="postgresql://viziqo:your-strong-postgres-password-here@postgres:5432/viziqo?schema=viziqo"

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-strong-redis-password-here

# JWT Secrets (generate strong random strings - minimum 32 characters)
JWT_SECRET=your-super-secret-jwt-key-min-32-chars-change-in-production
JWT_REFRESH_SECRET=your-refresh-secret-min-32-chars-change-in-production
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Email Provider
EMAIL_PROVIDER=sendgrid
SENDGRID_API_KEY=your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
SENDGRID_FROM_NAME=VIZIQO

# WhatsApp (optional)
META_ACCESS_TOKEN=your-meta-token
META_PHONE_NUMBER_ID=your-meta-phone-number-id
META_BUSINESS_ACCOUNT_ID=your-meta-business-account-id

# App URLs
# IMPORTANT: Update FRONTEND_URL after deploying frontend!
FRONTEND_URL=http://localhost:3000  # Placeholder - update after frontend deployment
API_URL=http://YOUR_EC2_PUBLIC_IP:4000  # Replace with your actual EC2 IP

# OAuth (optional - auto-constructed from API_URL)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_PATH=/api/v1/auth/google/callback

LINKEDIN_CLIENT_ID=your-linkedin-client-id
LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret
LINKEDIN_CALLBACK_PATH=/api/v1/auth/linkedin/callback

# Other (optional)
NODE_ENV=production
PORT=4000
THROTTLE_TTL=60
THROTTLE_LIMIT=100
EOF
```

**Step 2: Create `.env` file** (only for Docker Compose variable substitution)

```bash
# Extract only REDIS_PASSWORD (needed for Redis command line in docker-compose.yml)
grep '^REDIS_PASSWORD=' .env.production > .env

# Verify it was created correctly
cat .env
# Should show: REDIS_PASSWORD=your-strong-redis-password-here
```

**Why two files?**
- **`.env.production`** → Contains ALL environment variables, loaded into containers via `env_file:` directive
- **`.env`** → Only contains `REDIS_PASSWORD` for Docker Compose to substitute `${REDIS_PASSWORD}` in the YAML file

**Important Notes:**
- Replace `YOUR_EC2_PUBLIC_IP` with your actual EC2 public IP address
- Use strong, unique passwords (generate with: `openssl rand -base64 32`)
- Both files are gitignored - never commit them to git
- Update `FRONTEND_URL` after deploying your frontend (see Step 3 below)

#### 4.4 Build and Deploy

```bash
# Stop any existing containers (if any)
docker-compose -f docker-compose.free-prod.yml down

# Build and start services
# Docker Compose automatically reads .env file for variable substitution
docker-compose -f docker-compose.free-prod.yml up -d --build

# Check logs (press Ctrl+C to exit)
docker-compose -f docker-compose.free-prod.yml logs -f

# Check running containers (in another terminal)
docker ps
```

**Expected output from `docker ps`:**
```
CONTAINER ID   IMAGE                    STATUS         PORTS                    NAMES
xxxxxxxxxxxxx  campaign-api             Up 2 minutes  0.0.0.0:4000->4000/tcp   viziqo-api
xxxxxxxxxxxxx  postgres:16-alpine       Up 2 minutes  0.0.0.0:5432->5432/tcp   viziqo-postgres
xxxxxxxxxxxxx  redis:7-alpine           Up 2 minutes  0.0.0.0:6379->6379/tcp     viziqo-redis
```

**Note**: The `down` command stops and removes containers. Use `up -d` to start them in detached mode (runs in background).

#### 4.5 Run Database Migrations

```bash
# Enter API container
docker exec -it viziqo-api sh

# Inside container, run migrations
cd /app
npm run db:migrate:deploy
npm run db:seed  # If you have seed data

# Exit container
exit
```

---

### **Step 5: Configure Nginx (Optional but Recommended) (10 min)**

#### 5.1 Install Nginx

```bash
sudo yum install -y nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

#### 5.2 Configure Nginx

Create `/etc/nginx/conf.d/viziqo.conf`:

```nginx
server {
    listen 80;
    server_name YOUR_EC2_PUBLIC_IP;

    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

#### 5.3 Test and Reload

```bash
# Test configuration
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx
```

---

### **Step 6: Setup Auto-Start on Reboot (5 min)**

Create systemd service for Docker Compose:

```bash
# Create service file
sudo nano /etc/systemd/system/viziqo.service
```

Add this content:

```ini
[Unit]
Description=VIZIQO Application
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/home/ec2-user/viziqo/Campaign
ExecStart=/usr/local/bin/docker-compose -f docker-compose.free-prod.yml up -d
ExecStop=/usr/local/bin/docker-compose -f docker-compose.free-prod.yml down
User=ec2-user

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable viziqo
sudo systemctl start viziqo
```

---

### **Step 7: Test Deployment (5 min)**

```bash
# Test API health endpoint
curl http://YOUR_EC2_PUBLIC_IP:4000/health

# Or through nginx
curl http://YOUR_EC2_PUBLIC_IP/health

# Check API docs
curl http://YOUR_EC2_PUBLIC_IP:4000/docs
```

---

## ✅ Verification Checklist

- [ ] EC2 instance running (t3.micro)
- [ ] PostgreSQL container running (Docker)
- [ ] Security groups configured correctly
- [ ] Docker and Docker Compose installed
- [ ] Application deployed and running
- [ ] Database migrations completed
- [ ] API health endpoint responding
- [ ] Nginx configured (optional)
- [ ] Auto-start on reboot configured
- [ ] Frontend deployed and URL obtained
- [ ] Backend `.env.production` updated with frontend URL
- [ ] API restarted after frontend URL update

---

## 📊 Cost Monitoring

### Setup AWS Budget Alert

1. Go to **AWS Budgets** → **Create Budget**
2. **Budget Type**: Cost budget
3. **Amount**: $5 (to get early warning)
4. **Alert**: Email when > 80% of free tier limits
5. **Create**

### Monitor Free Tier Usage

1. Go to **AWS Billing Dashboard**
2. Click **Free Tier** tab
3. Monitor:
   - EC2 usage (should be < 750 hours/month)
   - EC2 usage (should be < 750 hours/month)
   - EBS storage (should be < 30GB)
   - Data transfer (should be < 100GB/month)

### Cost Optimization Tips

1. **Use t3.micro only** (not t3.small or larger)
2. **Use db.t2.micro only** (not larger instances)
3. **Keep storage under 30GB**
4. **Monitor data transfer** (stay under 100GB/month)
5. **Disable backups** for beta (enable later for production)
6. **Stop instances** when not testing (if you want to save credits)

---

## 🔄 Updating Application

```bash
# SSH into EC2
ssh -i your-key.pem ec2-user@YOUR_EC2_PUBLIC_IP

# Navigate to app directory
cd ~/viziqo/Campaign

# Pull latest changes
git pull

# Stop existing containers
docker-compose -f docker-compose.free-prod.yml down

# Rebuild and restart
docker-compose -f docker-compose.free-prod.yml up -d --build

# Check logs
docker-compose -f docker-compose.free-prod.yml logs -f api
```

---

## 🚨 Troubleshooting

### API Not Responding

```bash
# Check if containers are running
docker ps

# Check logs
docker-compose -f docker-compose.free-prod.yml logs api

# Restart services
docker-compose -f docker-compose.free-prod.yml restart
```

### Database Connection Issues

```bash
# Test PostgreSQL connection from EC2 (inside Docker)
docker exec -it viziqo-postgres psql -U viziqo -d viziqo

# Check security group rules
# Ensure PostgreSQL container is running
docker ps | grep postgres
```

### Docker Build Error - pnpm install fails

If you see:
```
failed to solve: process "/bin/sh -c pnpm install --frozen-lockfile" did not complete successfully: exit code: 1
```

**Solution:**
```bash
# Check if all package.json files are present in the repository
# The Dockerfile needs all workspace package.json files

# Verify the build context includes all necessary files
ls -la packages/*/package.json

# Try building with more verbose output
docker-compose -f docker-compose.free-prod.yml build --progress=plain --no-cache api
```

### Docker Buildx Error

If you see:
```
compose build requires buildx 0.17 or later
```

**Solution:**
```bash
# Install Docker Buildx
mkdir -p ~/.docker/cli-plugins
# Get the latest buildx version
BUILDX_VERSION=$(curl -s https://api.github.com/repos/docker/buildx/releases/latest | grep 'tag_name' | cut -d'"' -f4 | sed 's/v//')
curl -SL "https://github.com/docker/buildx/releases/download/v${BUILDX_VERSION}/buildx-v${BUILDX_VERSION}.linux-amd64" -o ~/.docker/cli-plugins/docker-buildx
chmod +x ~/.docker/cli-plugins/docker-buildx

# Verify installation
docker buildx version

# Try building again
docker-compose -f docker-compose.free-prod.yml up -d --build
```

### Docker Compose Variable Warnings

If you see warnings like:
```
WARN[0000] The "REDIS_PASSWORD" variable is not set. Defaulting to a blank string.
```

**Solution:**
```bash
# Make sure .env file exists and contains REDIS_PASSWORD
cat .env
# Should show: REDIS_PASSWORD=your-password

# If missing, create it:
grep '^REDIS_PASSWORD=' .env.production > .env

# Verify location (must be in same directory as docker-compose.free-prod.yml)
pwd
ls -la .env docker-compose.free-prod.yml
```

### System Hangs / Out of Memory (OOM)

If your EC2 instance hangs or becomes unresponsive during Docker build:

**Symptoms:**
- SSH connection drops
- System becomes completely unresponsive
- `docker ps` shows nothing or hangs

**Immediate Recovery:**
1. Go to **EC2 Console** → **Instances**
2. Select your instance
3. **Instance State** → **Reboot Instance** (or **Stop** then **Start**)
4. Wait 2-3 minutes for instance to come back online
5. SSH back in: `ssh -i your-key.pem ec2-user@YOUR_EC2_PUBLIC_IP`

**Prevention:**
```bash
# Add swap space (see Step 3.4 in setup guide)
sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Verify swap
free -h
```

**Alternative Solutions:**
1. **Upgrade to t3.small** (2GB RAM) - more reliable, ~$7.50/month
2. **Build locally** and push image to Docker Hub, then pull on EC2
3. **Use GitHub Actions** to build and push Docker image, then pull on EC2

### High Costs Warning

1. Check **AWS Cost Explorer**
2. Identify which service is costing money
3. Verify you're using free tier eligible instances
4. Check for unexpected services (EKS, ALB, etc.)

---

## 🔄 Deployment Order (Important!)

### The Circular Dependency Problem

**Backend needs frontend URL for:**
- CORS configuration (`FRONTEND_URL`)
- OAuth redirects (`FRONTEND_URL`)
- Email links (`FRONTEND_URL`)
- WebSocket origins (`FRONTEND_URL`)
- Unsubscribe links (`FRONTEND_URL`)

**Frontend needs API URL for:**
- All API requests (`NEXT_PUBLIC_API_URL`)

### Solution: Deploy in Stages

#### Step 1: Deploy API First (with placeholder)

1. **Deploy API on EC2** with placeholder frontend URL:
   ```bash
   # In .env.production, use placeholder:
   FRONTEND_URL=http://localhost:3000  # Placeholder - will update later
   API_URL=http://YOUR_EC2_PUBLIC_IP:4000  # Your actual EC2 IP
   ```

2. **API will work** (backend has fallback to `http://localhost:3000` if not set)

3. **Get your API URL**: `http://YOUR_EC2_PUBLIC_IP:4000`

#### Step 2: Deploy Frontend

1. **Deploy frontend to Vercel** (free)
2. **Set environment variable** in Vercel:
   ```
   NEXT_PUBLIC_API_URL=http://YOUR_EC2_PUBLIC_IP:4000
   ```
3. **Get your frontend URL**: `https://your-app.vercel.app`

#### Step 3: Update Backend with Frontend URL

1. **SSH into EC2**:
   ```bash
   ssh -i your-key.pem ec2-user@YOUR_EC2_PUBLIC_IP
   ```

2. **Update `.env.production`**:
   ```bash
   cd ~/viziqo/Campaign
   nano .env.production
   # Update this single line:
   FRONTEND_URL=https://your-app.vercel.app
   ```

3. **Restart API**:
   ```bash
   # Restart just the API service (recommended)
   docker-compose -f docker-compose.free-prod.yml restart api
   
   # Or stop and start all services (if you changed shared config)
   docker-compose -f docker-compose.free-prod.yml down
   docker-compose -f docker-compose.free-prod.yml up -d
   ```

4. **Verify CORS works**:
   ```bash
   # Test from browser console on frontend:
   fetch('http://YOUR_EC2_PUBLIC_IP:4000/api/v1/health')
   ```

### Why This Order?

- ✅ **Backend can start** with placeholder (has fallbacks)
- ✅ **Frontend gets real API URL** immediately
- ✅ **Update backend** once frontend is deployed
- ✅ **One restart** to connect everything

---

## 📈 Scaling Path (When You Get Customers)

### Option 1: Upgrade EC2 Instance
- Change from t3.micro to t3.small (~$7.50/month)
- Or t3.medium (~$30/month)

### Option 2: Add Load Balancer
- Use Application Load Balancer (~$16/month)
- Better for production traffic

### Option 3: Migrate to EKS
- Use your saved AWS credits
- Better for scaling to multiple instances
- See `AWS-EKS-QUICK-START.md` for EKS setup

---

## 📚 Additional Resources

- [AWS Free Tier Details](https://aws.amazon.com/free/)
- [EC2 Pricing](https://aws.amazon.com/ec2/pricing/)
- [RDS vs Docker PostgreSQL Comparison](./RDS-VS-DOCKER-POSTGRES.md)
- [AWS Cost Calculator](https://calculator.aws/)

---

## 🎯 Summary

**You now have:**
- ✅ VIZIQO running on AWS
- ✅ $0/month for 12 months (free tier)
- ✅ ~4.5 months additional coverage with $100 credits
- ✅ Total: ~16.5 months at minimal/no cost
- ✅ Easy migration path to EKS when ready

**Next Steps:**
1. Set up custom domain (optional)
2. Configure SSL certificate (Let's Encrypt)
3. Set up monitoring (CloudWatch free tier)
4. Plan migration to EKS when you get customers

---

**Need help?** Check the troubleshooting section or refer to `AWS-EKS-QUICK-START.md` for production setup.

