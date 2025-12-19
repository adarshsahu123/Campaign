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

## 🚀 Step-by-Step Setup

### **Step 1: Create EC2 Instance (10 min)**

#### 1.1 Launch EC2 Instance

1. Go to **EC2 Console** → **Launch Instance**
2. **Name**: `viziqo-api-beta`
3. **AMI**: Amazon Linux 2023 (free tier eligible)
4. **Instance Type**: `t3.micro` (⚠️ Must be t3.micro for free tier)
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

# Verify installations
docker --version
docker-compose --version
```

#### 3.3 Install Git

```bash
# Install Git (for cloning repository)
sudo yum install -y git

# Verify
git --version
```

**Note**: Node.js is **NOT needed on the EC2 host** - it's already included in the Dockerfile (`node:24-alpine` base image). All building and running happens inside Docker containers.

---

### **Step 4: Deploy Application (20 min)**

#### 4.1 Clone Repository

```bash
# Create app directory
mkdir -p ~/viziqo
cd ~/viziqo

# Clone your repository
git clone https://github.com/your-username/viziqo.git .

# Or upload files using SCP from your local machine:
# scp -i your-key.pem -r /path/to/viziqo ec2-user@YOUR_EC2_PUBLIC_IP:~/viziqo
```

#### 4.2 Use Docker Compose File

**Note**: Node.js is already included in the Dockerfile (`node:24-alpine` base image), so you don't need to install it on the EC2 host.

The project already includes `docker-compose.free-prod.yml` which sets up:
- ✅ PostgreSQL (Docker - $0/month)
- ✅ Redis
- ✅ API

No need to create a new file - just use the existing one!

#### 4.3 Create Environment File

**Location**: Create `.env.production` at the **root** of your project (same directory as `docker-compose.free-prod.yml`)

```
Campaign/
├── .env.production          ← Create here (root level)
├── docker-compose.free-prod.yml
├── apps/
└── packages/
```

Create `.env.production` (single source of truth - no duplication):

```bash
# Database (Docker PostgreSQL - runs on same EC2)
POSTGRES_PASSWORD=your-strong-postgres-password-here  # Used by docker-compose for PostgreSQL container
DATABASE_URL="postgresql://viziqo:your-strong-postgres-password-here@postgres:5432/viziqo?schema=viziqo"  # Use same password as POSTGRES_PASSWORD above

# Redis (REDIS_HOST and REDIS_PORT are set in docker-compose, but include for completeness)
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-strong-redis-password-here

# JWT Secrets (generate strong random strings)
JWT_SECRET=your-super-secret-jwt-key-min-32-chars-change-in-production
JWT_REFRESH_SECRET=your-refresh-secret-min-32-chars-change-in-production

# Email Provider
SENDGRID_API_KEY=your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com

# WhatsApp (optional)
META_ACCESS_TOKEN=your-meta-token

# App URLs
# IMPORTANT: Update FRONTEND_URL after deploying frontend!
# Step 1: Deploy API first with placeholder frontend URL
# Step 2: Deploy frontend and get actual URL
# Step 3: Update FRONTEND_URL and restart API

# Single source of truth for frontend URL (used for CORS, OAuth redirects, email links, WebSocket)
FRONTEND_URL=https://your-frontend-url.vercel.app  # Update after frontend deployment

# API URL (used for OAuth callback URLs - auto-constructed if not set)
API_URL=http://YOUR_EC2_PUBLIC_IP:4000  # Your EC2 API URL

# OAuth Callback Paths (auto-constructed with API_URL, or set full GOOGLE_CALLBACK_URL if needed)
GOOGLE_CALLBACK_PATH=/api/v1/auth/google/callback
LINKEDIN_CALLBACK_PATH=/api/v1/auth/linkedin/callback
# Callback URLs are auto-constructed: ${API_URL}${GOOGLE_CALLBACK_PATH}
```

**Note**: Docker Compose loads all variables from this file via `env_file`. No need to duplicate them in the `environment` section.

**Deployment Order:**
1. **Deploy API first** with placeholder `FRONTEND_URL` (or use `http://localhost:3000` as fallback)
2. **Deploy frontend** to Vercel and get the actual URL
3. **Update `.env.production`** - set `FRONTEND_URL` to actual frontend URL
4. **Restart API**: `docker-compose -f docker-compose.free-prod.yml restart api`

**Note**: OAuth callback URLs (`GOOGLE_CALLBACK_URL`, `LINKEDIN_CALLBACK_URL`) are **auto-constructed** from `API_URL`, so you don't need to set them manually!

#### 5.4 Build and Deploy

```bash
# Load environment variables
export $(cat .env.production | xargs)

# Build and start services
docker-compose -f docker-compose.free-prod.yml up -d --build

# Check logs
docker-compose -f docker-compose.free-prod.yml logs -f

# Check running containers
docker ps
```

#### 5.5 Run Database Migrations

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

### **Step 6: Configure Nginx (Optional but Recommended) (10 min)**

#### 6.1 Install Nginx

```bash
sudo yum install -y nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

#### 6.2 Configure Nginx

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

#### 6.3 Test and Reload

```bash
# Test configuration
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx
```

---

### **Step 7: Setup Auto-Start on Reboot (5 min)**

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
WorkingDirectory=/home/ec2-user/viziqo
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

### **Step 8: Test Deployment (5 min)**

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
cd ~/viziqo

# Pull latest changes
git pull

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

### High Costs Warning

1. Check **AWS Cost Explorer**
2. Identify which service is costing money
3. Verify you're using free tier eligible instances
4. Check for unexpected services (EKS, ALB, etc.)

---

## 🔄 Deployment Order (Important!)

### The Circular Dependency Problem

**Backend needs frontend URL for:**
- CORS configuration (`APP_URL`)
- OAuth redirects (`WEB_URL`, `APP_URL`)
- Email links (`WEB_URL`, `FRONTEND_URL`)
- WebSocket origins (`APP_URL`)
- Unsubscribe links (`WEB_URL`)

**Frontend needs API URL for:**
- All API requests (`NEXT_PUBLIC_API_URL`)

### Solution: Deploy in Stages

#### Step 1: Deploy API First (with placeholder)

1. **Deploy API on EC2** with placeholder frontend URL:
   ```bash
   # In .env.production, use placeholder:
   WEB_URL=https://placeholder.vercel.app
   APP_URL=https://placeholder.vercel.app
   FRONTEND_URL=https://placeholder.vercel.app
   CORS_ORIGIN=https://placeholder.vercel.app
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
   cd ~/viziqo
   nano .env.production
   # Update this single line (no duplication!):
   FRONTEND_URL=https://your-app.vercel.app
   ```

3. **Restart API**:
   ```bash
   docker-compose -f docker-compose.free-prod.yml restart api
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

