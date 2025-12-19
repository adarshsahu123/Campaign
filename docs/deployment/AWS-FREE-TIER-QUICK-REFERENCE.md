# 🆓 AWS Free Tier Quick Reference

**Quick commands and checklist for AWS free tier deployment**

---

## 📋 Quick Checklist

### Before You Start
- [ ] AWS account with $100 credits
- [ ] AWS CLI installed and configured
- [ ] SSH key pair created
- [ ] Repository cloned locally

### EC2 Setup
- [ ] EC2 t3.micro instance launched (free tier)
- [ ] Security group configured (ports 22, 80, 443, 4000)
- [ ] SSH access verified
- [ ] Docker and Docker Compose installed

### RDS Setup
- [ ] RDS db.t2.micro PostgreSQL created (free tier)
- [ ] Database name: `viziqo`
- [ ] Security group allows EC2 access
- [ ] Connection tested

### Application Deployment
- [ ] Repository cloned on EC2
- [ ] Environment variables configured
- [ ] Docker Compose deployed
- [ ] Database migrations run
- [ ] API health check passing

### Cost Monitoring
- [ ] AWS Budget alert set up ($5 threshold)
- [ ] Free tier usage alerts enabled
- [ ] Cost Explorer bookmarked

---

## 🚀 Quick Commands

### EC2 Setup (One Command)

```bash
# Run setup script on EC2
curl -sSL https://raw.githubusercontent.com/your-repo/viziqo/main/scripts/aws-ec2-setup.sh | bash

# Or manually:
ssh -i your-key.pem ec2-user@YOUR_EC2_IP
# Then run: bash <(curl -sSL https://raw.githubusercontent.com/your-repo/viziqo/main/scripts/aws-ec2-setup.sh)
```

### Deploy Application

```bash
# SSH into EC2
ssh -i your-key.pem ec2-user@YOUR_EC2_IP

# Navigate to app
cd ~/viziqo

# Load environment
export $(cat .env.production | xargs)

# Deploy
docker-compose -f docker-compose.prod.yml up -d --build

# Check logs
docker-compose -f docker-compose.prod.yml logs -f
```

### Update Application

```bash
# SSH into EC2
ssh -i your-key.pem ec2-user@YOUR_EC2_IP

# Pull latest
cd ~/viziqo
git pull

# Rebuild and restart
docker-compose -f docker-compose.prod.yml up -d --build
```

### Check Status

```bash
# Check containers
docker ps

# Check logs
docker-compose -f docker-compose.prod.yml logs api

# Test API
curl http://YOUR_EC2_IP:4000/health
```

---

## 💰 Cost Monitoring Commands

### Check Current Costs

```bash
# Using AWS CLI
aws ce get-cost-and-usage \
  --time-period Start=2024-01-01,End=2024-01-31 \
  --granularity MONTHLY \
  --metrics BlendedCost
```

### Check Free Tier Usage

1. Go to: AWS Console → Billing → Free Tier
2. Check:
   - EC2: Should be < 750 hours
   - RDS: Should be < 750 hours
   - EBS: Should be < 30GB
   - Data Transfer: Should be < 100GB

---

## 🔧 Troubleshooting

### API Not Responding

```bash
# Check containers
docker ps

# Check logs
docker-compose -f docker-compose.prod.yml logs api

# Restart
docker-compose -f docker-compose.prod.yml restart api
```

### Database Connection Issues

```bash
# Test RDS connection
psql -h YOUR_RDS_ENDPOINT -U viziqo_admin -d viziqo

# Check security groups
# EC2 security group should allow outbound to RDS
# RDS security group should allow inbound from EC2
```

### High Costs

1. Check AWS Cost Explorer
2. Verify instance types (t3.micro, db.t2.micro)
3. Check for unexpected services (ALB, EKS, etc.)
4. Review data transfer usage

---

## 📊 Instance Details

### EC2 t3.micro (Free Tier)
- **vCPU**: 2
- **RAM**: 1GB
- **Network**: Up to 5 Gbps
- **Cost**: $0/month (750 hours free)

### RDS db.t2.micro (Free Tier)
- **vCPU**: 1
- **RAM**: 1GB
- **Storage**: 20GB (free tier)
- **Cost**: $0/month (750 hours free)

---

## 🔗 Important Links

- **Full Setup Guide**: [`AWS-FREE-TIER-SETUP.md`](./AWS-FREE-TIER-SETUP.md)
- **Cost Monitoring**: [`AWS-COST-MONITORING.md`](./AWS-COST-MONITORING.md)
- **EKS Setup** (for later): [`AWS-EKS-QUICK-START.md`](./AWS-EKS-QUICK-START.md)

---

## ⚠️ Common Mistakes

1. ❌ Using t3.small instead of t3.micro
2. ❌ Creating ALB/NLB (costs $16/month)
3. ❌ Using EKS (costs $72/month)
4. ❌ Exceeding 30GB EBS storage
5. ❌ Exceeding 100GB data transfer

---

## ✅ Success Criteria

- [ ] API responding at `http://YOUR_EC2_IP:4000/health`
- [ ] Database migrations completed
- [ ] Cost is $0/month (within free tier)
- [ ] Budget alerts configured
- [ ] Auto-start on reboot configured

---

**Need help?** See the full guide: [`AWS-FREE-TIER-SETUP.md`](./AWS-FREE-TIER-SETUP.md)

