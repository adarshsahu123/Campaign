# 💰 AWS Cost Monitoring & Optimization Guide

**Keep your AWS costs at $0 during beta launch**

---

## 🎯 Goal

Monitor and optimize AWS costs to stay within **free tier limits** and maximize your $100-200 credits for 6+ months.

---

## 📊 Free Tier Limits (First 12 Months)

### Services You're Using:

| Service | Free Tier Limit | Your Usage | Status |
|---------|----------------|------------|--------|
| **EC2 t3.micro** | 750 hours/month | 730 hours (24/7) | ✅ Within limit |
| **RDS db.t2.micro** | 750 hours/month | 730 hours (24/7) | ✅ Within limit |
| **EBS Storage** | 30GB | ~20-30GB | ✅ Within limit |
| **S3 Storage** | 5GB | < 5GB | ✅ Within limit |
| **Data Transfer Out** | 100GB/month | < 100GB | ✅ Within limit |
| **CloudWatch Logs** | 5GB/month | < 5GB | ✅ Within limit |

**If you stay within these limits: $0/month for 12 months**

---

## 🔔 Setup Cost Alerts

### Step 1: Create AWS Budget

1. Go to **AWS Billing Dashboard** → **Budgets**
2. Click **Create Budget**
3. **Budget Type**: Cost budget
4. **Budget Name**: `Beta Launch Budget`
5. **Budget Amount**: `$5` (early warning)
6. **Period**: Monthly
7. **Alert Thresholds**:
   - 50% of budget ($2.50)
   - 80% of budget ($4.00)
   - 100% of budget ($5.00)
8. **Email Alerts**: Your email address
9. **Create Budget**

### Step 2: Setup Free Tier Usage Alerts

1. Go to **AWS Billing Dashboard** → **Preferences**
2. Enable **Free Tier Usage Alerts**
3. Set alerts for:
   - EC2 usage > 700 hours/month
   - RDS usage > 700 hours/month
   - EBS storage > 25GB
   - Data transfer > 90GB/month

---

## 📈 Monitor Your Usage

### Daily Check (5 minutes)

1. **AWS Billing Dashboard** → **Cost Explorer**
2. Check **Current Month** costs
3. Verify: Should be $0 if within free tier

### Weekly Check (10 minutes)

1. **AWS Billing Dashboard** → **Free Tier** tab
2. Check usage for each service:
   - EC2: Should be < 750 hours
   - RDS: Should be < 750 hours
   - EBS: Should be < 30GB
   - Data Transfer: Should be < 100GB

### Monthly Check (15 minutes)

1. Review **Cost Explorer** → **Monthly costs**
2. Check for unexpected charges
3. Review **Free Tier** usage vs limits
4. Adjust if needed

---

## 💡 Cost Optimization Tips

### 1. Use Correct Instance Types

✅ **DO:**
- EC2: `t3.micro` (free tier eligible)
- RDS: `db.t2.micro` (free tier eligible)

❌ **DON'T:**
- EC2: `t3.small`, `t3.medium` (NOT free tier)
- RDS: `db.t3.micro` or larger (NOT free tier)

### 2. Minimize Storage

✅ **DO:**
- Use 20-25GB for EBS (under 30GB limit)
- Use < 5GB for S3
- Clean up old logs regularly

❌ **DON'T:**
- Allocate more than 30GB EBS
- Store large files in S3 unnecessarily

### 3. Minimize Data Transfer

✅ **DO:**
- Use CloudFront for static assets (free tier)
- Compress API responses
- Cache responses when possible

❌ **DON'T:**
- Serve large files directly from EC2
- Exceed 100GB/month data transfer

### 4. Disable Unnecessary Services

✅ **DO:**
- Disable RDS automated backups (for beta)
- Disable CloudWatch detailed monitoring
- Use basic monitoring only

❌ **DON'T:**
- Create load balancers (ALB/NLB cost ~$16/month)
- Use EKS (costs $72/month for control plane)
- Use ElastiCache (not in free tier)

### 5. Stop Instances When Not Testing

If you're not actively testing:

```bash
# Stop EC2 instance (saves compute hours)
aws ec2 stop-instances --instance-ids i-xxxxx

# Stop RDS instance (saves compute hours)
aws rds stop-db-instance --db-instance-identifier viziqo-db-beta
```

**Note**: This pauses your service but saves free tier hours for later use.

---

## 🚨 Common Cost Mistakes

### Mistake 1: Using Wrong Instance Type

❌ **Wrong**: `t3.small` or `t3.medium`  
✅ **Right**: `t3.micro` (only free tier eligible)

**Cost Impact**: $7.50-30/month instead of $0

### Mistake 2: Creating Load Balancer

❌ **Wrong**: Using ALB or NLB for beta  
✅ **Right**: Use EC2 public IP directly

**Cost Impact**: +$16/month

### Mistake 3: Using EKS

❌ **Wrong**: Setting up EKS for beta  
✅ **Right**: Use EC2 + RDS directly

**Cost Impact**: +$72/month (EKS control plane)

### Mistake 4: Exceeding Storage Limits

❌ **Wrong**: Allocating 50GB+ EBS  
✅ **Right**: Keep under 30GB

**Cost Impact**: ~$2/month per 10GB over limit

### Mistake 5: High Data Transfer

❌ **Wrong**: Serving large files, no caching  
✅ **Right**: Use CloudFront, compress responses

**Cost Impact**: ~$9 per 100GB over limit

---

## 📊 Expected Costs

### Scenario 1: Within Free Tier (Months 1-12)

```
EC2 t3.micro:     $0 (750 hours free)
RDS db.t2.micro:  $0 (750 hours free)
EBS 30GB:         $0 (30GB free)
S3 5GB:           $0 (5GB free)
Data Transfer:    $0 (100GB free)
CloudWatch:       $0 (5GB logs free)
─────────────────────────────────
Total:            $0/month
```

### Scenario 2: After Free Tier (Using Credits)

```
EC2 t3.micro:     $7.50/month
RDS db.t2.micro:  $12.40/month
EBS 30GB:         $2.40/month
S3 5GB:           $0.12/month
Data Transfer:    $0 (100GB free)
CloudWatch:       $0 (5GB logs free)
─────────────────────────────────
Total:            ~$22.30/month
```

**$100 credits ÷ $22.30/month = ~4.5 months**

### Scenario 3: With Mistakes (What to Avoid)

```
EC2 t3.small:     $15/month ❌
RDS db.t3.micro:  $15/month ❌
ALB:              $16/month ❌
EBS 50GB:         $4/month ❌
─────────────────────────────────
Total:            ~$50/month ❌
```

**$100 credits ÷ $50/month = ~2 months** (wasteful!)

---

## 🔍 Cost Investigation

### If You See Unexpected Charges

1. **Check Cost Explorer** → **By Service**
   - Identify which service is costing money
   - Check for unexpected services

2. **Check Free Tier Usage**
   - Are you exceeding limits?
   - Using wrong instance types?

3. **Check for Orphaned Resources**
   - Stopped instances still incur storage costs
   - Unused EBS volumes
   - Old snapshots

4. **Review Recent Changes**
   - Did you create any new services?
   - Changed instance types?

### Common Unexpected Charges

- **EBS Snapshots**: ~$0.05/GB/month
- **Data Transfer In**: Usually free, but check
- **CloudWatch Metrics**: Free tier covers basic monitoring
- **ElastiCache**: Not in free tier (~$15/month)
- **Route 53**: Not in free tier (~$0.50/month per hosted zone)

---

## 📋 Monthly Cost Checklist

At the start of each month:

- [ ] Review previous month's costs
- [ ] Check free tier usage vs limits
- [ ] Verify instance types (t3.micro, db.t2.micro)
- [ ] Check for orphaned resources
- [ ] Review data transfer usage
- [ ] Update budget alerts if needed
- [ ] Document any changes

---

## 🎯 Maximizing Credits

### Earn Additional $100 Credits

Complete these activities to get $200 total:

1. ✅ **Launch EC2 instance** (you're doing this!)
2. ✅ **Create RDS database** (you're doing this!)
3. ⬜ **Set up AWS Budgets** (do this now!)
4. ⬜ **Use Amazon Bedrock playground**
5. ⬜ **Create Lambda web app**

**Total**: $200 credits = ~9 months after free tier expires

---

## 📊 Cost Tracking Spreadsheet

Create a simple spreadsheet to track:

| Month | EC2 Hours | RDS Hours | EBS GB | Data Transfer GB | Cost | Credits Remaining |
|-------|-----------|-----------|--------|------------------|------|-------------------|
| Month 1 | 730 | 730 | 25 | 10 | $0 | $100 |
| Month 2 | 730 | 730 | 25 | 15 | $0 | $100 |
| ... | ... | ... | ... | ... | ... | ... |
| Month 13 | 730 | 730 | 25 | 20 | $22.30 | $77.70 |

---

## 🚀 When to Upgrade

### Signs You Need to Upgrade:

1. **Traffic increasing**: > 1000 requests/day
2. **Performance issues**: Slow response times
3. **Free tier expiring**: 12 months passed
4. **Credits running low**: < $20 remaining
5. **Getting customers**: Time for production setup

### Upgrade Path:

1. **Short-term**: Upgrade EC2 to t3.small (~$7.50/month)
2. **Medium-term**: Add ALB (~$16/month)
3. **Long-term**: Migrate to EKS (use saved credits)

---

## 📚 Resources

- [AWS Free Tier](https://aws.amazon.com/free/)
- [AWS Cost Explorer](https://console.aws.amazon.com/cost-management/home)
- [AWS Pricing Calculator](https://calculator.aws/)
- [AWS Budgets Documentation](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

---

## ✅ Summary

**To stay at $0/month:**
1. ✅ Use t3.micro and db.t2.micro only
2. ✅ Stay within free tier limits
3. ✅ Monitor usage weekly
4. ✅ Set up cost alerts
5. ✅ Avoid unnecessary services (ALB, EKS, ElastiCache)

**With $100 credits:**
- 12 months free tier + 4.5 months on credits = **~16.5 months total**

**With $200 credits:**
- 12 months free tier + 9 months on credits = **~21 months total**

---

**Remember**: The goal is to run for 6+ months at $0 cost. Stay within free tier limits and you'll achieve this easily! 🎉

