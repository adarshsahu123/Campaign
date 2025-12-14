# 📧 AWS SES Email - End-to-End Testing Guide

## 🎯 Overview

This guide will walk you through setting up AWS SES and testing the complete email flow:
1. Send email via API
2. Track delivery via webhooks
3. Monitor campaign analytics

---

## 🔧 Part 1: AWS SES Configuration

### Step 1: Create AWS Account & Access SES

1. Go to https://console.aws.amazon.com
2. Navigate to **SES (Simple Email Service)**
3. Select region (e.g., `us-east-1`)

---

### Step 2: Verify Email Addresses (Sandbox Mode)

**In SES Console:**

1. Click **"Verified identities"** in left sidebar
2. Click **"Create identity"**
3. Choose **"Email address"**
4. Enter your test email (e.g., `your-email@gmail.com`)
5. Click **"Create identity"**
6. Check your inbox for verification email
7. Click the verification link

**Repeat for:**
- ✅ Sender email (FROM address)
- ✅ Test recipient email (TO address)

> **Note:** In sandbox mode, you can only send to verified emails. Request production access to send to anyone.

---

### Step 3: Create IAM User with SES Permissions

1. Go to **IAM Console** → **Users** → **Create User**
2. User name: `viziqo-ses-user`
3. **Permissions:** Attach policy `AmazonSESFullAccess`
4. Create user

**Generate Access Keys:**
1. Click on the user
2. **Security credentials** tab
3. **Create access key**
4. Choose **"Application running outside AWS"**
5. **Save these credentials:**
   - `AWS_ACCESS_KEY_ID`
   - `AWS_SECRET_ACCESS_KEY`

---

### Step 4: Configure SNS Topic for Webhooks

**Create SNS Topic:**

1. Go to **SNS Console** → **Topics** → **Create topic**
2. Type: **Standard**
3. Name: `viziqo-ses-events`
4. Click **Create topic**
5. **Copy the Topic ARN** (you'll need this)

**Configure Delivery Policy (for retries):**

1. Click on the topic
2. **Edit**
3. Scroll to **Delivery retry policy**
4. Set:
   ```json
   {
     "http": {
       "defaultHealthyRetryPolicy": {
         "minDelayTarget": 20,
         "maxDelayTarget": 3600,
         "numRetries": 100,
         "numMaxDelayRetries": 0,
         "numNoDelayRetries": 0,
         "numMinDelayRetries": 0,
         "backoffFunction": "exponential"
       }
     }
   }
   ```
5. **Save changes**

---

### Step 5: Configure SES to Send Events to SNS

**Set up Configuration Set:**

1. In **SES Console**, go to **Configuration sets**
2. Click **Create set**
3. Name: `viziqo-tracking`
4. Click **Create**

**Add Event Destinations:**

1. Click on your configuration set
2. Go to **Event destinations** tab
3. Click **Add destination**

**For each event type, create a destination:**

**Bounce Events:**
- Name: `viziqo-bounce`
- Event types: ✅ Bounce
- SNS Topic: Select `viziqo-ses-events`

**Delivery Events:**
- Name: `viziqo-delivery`
- Event types: ✅ Delivery
- SNS Topic: Select `viziqo-ses-events`

**Complaint Events:**
- Name: `viziqo-complaint`
- Event types: ✅ Complaint
- SNS Topic: Select `viziqo-ses-events`

**Open/Click Events (Optional):**
- Name: `viziqo-engagement`
- Event types: ✅ Open, ✅ Click
- SNS Topic: Select `viziqo-ses-events`

---

### Step 6: Set Up Webhook Endpoint (Local Testing)

**Option 1: Use ngrok (Recommended for testing)**

```bash
# Install ngrok: https://ngrok.com/download
# Run ngrok
ngrok http 4000
```

**You'll get a URL like:**
```
https://abc123.ngrok.io
```

**Option 2: Use Cloudflare Tunnel**

```bash
# Already configured in package.json
pnpm dev:tunnel
```

**Option 3: Use LocalTunnel**

```bash
npx localtunnel --port 4000
```

---

### Step 7: Subscribe Webhook to SNS Topic

1. Go back to **SNS Console** → **Topics** → `viziqo-ses-events`
2. Click **Create subscription**
3. Protocol: **HTTPS**
4. Endpoint: `https://YOUR-NGROK-URL.ngrok.io/webhooks/ses`
   - Example: `https://abc123.ngrok.io/webhooks/ses`
5. Click **Create subscription**

**The subscription will be "Pending confirmation"**

---

## ⚙️ Part 2: Application Configuration

### Step 1: Update Environment Variables

**Edit `apps/api/.env`:**

```env
# AWS SES Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA****************
AWS_SECRET_ACCESS_KEY=****************************************
AWS_SES_FROM_EMAIL=your-verified-email@example.com
AWS_SES_CONFIGURATION_SET=viziqo-tracking

# MongoDB (if not already set)
DATABASE_URL=mongodb://localhost:27017/viziqo

# Redis (if not already set)
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT (if not already set)
JWT_SECRET=your-super-secret-key-change-in-production

# Port
PORT=4000
```

---

### Step 2: Start Your Services

**Terminal 1: Start Application**
```bash
# From project root
pnpm dev
```

**Terminal 2: Start Webhook Tunnel**
```bash
# If using ngrok
ngrok http 4000

# Or if using our helper
pnpm dev:tunnel
```

**Verify Application is Running:**
```bash
# Test health check
curl http://localhost:4000/health/simple
```

---

### Step 3: Confirm SNS Subscription

**When your app starts:**

1. SNS will send a subscription confirmation to your webhook
2. In **development mode**, the app auto-confirms it
3. Check your terminal logs for:
   ```
   [WebhooksControllerV2] SES subscription confirmed successfully
   ```

**If auto-confirm doesn't work:**
1. Go to SNS Console → Topics → `viziqo-ses-events` → **Subscriptions**
2. Find your HTTPS subscription
3. Copy the **Confirmation URL**
4. Visit it in your browser

**Status should change to "Confirmed"** ✅

---

## 🧪 Part 3: End-to-End Testing

### Step 1: Login and Get Auth Token

```bash
# Create a user (if not already done)
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "password123",
    "name": "Admin User"
  }'

# Login
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "password123"
  }'
```

**Save the token from response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { ... }
}
```

---

### Step 2: Create a Contact

```bash
curl -X POST http://localhost:4000/api/v1/contacts \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "recipient@example.com",
    "name": "Test Recipient",
    "workspaceId": "YOUR_WORKSPACE_ID"
  }'
```

**Save the contact ID from response.**

---

### Step 3: Create an Email Campaign

```bash
curl -X POST http://localhost:4000/api/v1/campaigns \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Email Campaign",
    "channel": "EMAIL",
    "subject": "Hello from VIZIQO!",
    "content": {
      "html": "<h1>Hello!</h1><p>This is a test email from VIZIQO.</p>",
      "text": "Hello! This is a test email from VIZIQO."
    },
    "workspaceId": "YOUR_WORKSPACE_ID",
    "contactIds": ["YOUR_CONTACT_ID"]
  }'
```

**Save the campaign ID from response.**

---

### Step 4: Send the Campaign

```bash
curl -X POST http://localhost:4000/api/v1/campaigns/YOUR_CAMPAIGN_ID/send \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "message": "Campaign queued successfully",
  "campaignId": "...",
  "recipientCount": 1
}
```

---

### Step 5: Verify Email Sent

**Check Your Email Inbox:**
- You should receive the test email within 1-2 minutes
- Check spam folder if not in inbox

**Check Application Logs:**
```
[EmailProcessor] Processing email job...
[SESProvider] Email sent successfully: message-id-xxxxx
[EmailProcessor] Email job completed
```

**Check Campaign Status:**
```bash
curl http://localhost:4000/api/v1/campaigns/YOUR_CAMPAIGN_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Should show:**
```json
{
  "status": "SENT",
  "totalRecipients": 1,
  "sent": 1,
  "delivered": 0  // Will update when webhook arrives
}
```

---

### Step 6: Verify Webhooks

**When SES delivers the email, it sends a webhook to your app.**

**Check Terminal Logs:**
```
[WebhooksControllerV2] Received SES webhook (type: Notification)
[WebhooksControllerV2] SES webhook enqueued in 15ms
[WebhookProcessor] Processing webhook job...
[SESWebhookService] Delivery event: message-id-xxxxx
[WebhookProcessor] Webhook job completed
```

**Check Campaign Analytics:**
```bash
curl http://localhost:4000/api/v1/campaigns/YOUR_CAMPAIGN_ID/analytics \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Should show updated metrics:**
```json
{
  "metrics": {
    "sent": 1,
    "delivered": 1,  // ← Updated by webhook
    "opened": 0,
    "clicked": 0
  },
  "timeline": [ ... ],
  "messageStatus": {
    "sent": 1,
    "delivered": 1
  }
}
```

---

## 🎉 Success Criteria

### ✅ Email Flow Working:
- [x] Campaign created successfully
- [x] Email queued to BullMQ
- [x] Email sent via AWS SES
- [x] Email received in inbox
- [x] Campaign status = "SENT"

### ✅ Webhook Flow Working:
- [x] SNS subscription confirmed
- [x] Delivery webhook received
- [x] Webhook processed successfully
- [x] Campaign analytics updated
- [x] Message status = "DELIVERED"

---

## 🐛 Troubleshooting

### Email Not Sending

**Check 1: AWS Credentials**
```bash
# Test AWS access
aws ses verify-email-identity --email-address test@example.com --region us-east-1
```

**Check 2: Email Verified**
- Both sender and recipient must be verified in sandbox mode

**Check 3: Application Logs**
```bash
# Look for errors in terminal
grep ERROR apps/api/logs/app.log
```

**Check 4: Redis Running**
```bash
redis-cli ping
# Should return: PONG
```

---

### Webhooks Not Received

**Check 1: Subscription Confirmed**
- Go to SNS Console → Subscriptions
- Status should be "Confirmed" (not "Pending")

**Check 2: Webhook URL Accessible**
```bash
# Test from external service
curl https://YOUR-NGROK-URL.ngrok.io/health/simple
```

**Check 3: SNS Topic ARN Correct**
- Verify SES configuration set is using correct topic

**Check 4: Check SNS Delivery Logs**
- Go to SNS Console → Topics → Your topic → **Monitoring**
- Look for failed deliveries

---

### Campaign Status Stuck at "SENDING"

**This means webhooks aren't updating the status.**

**Fix:**
```bash
# Check BullMQ queue
curl http://localhost:4000/admin/webhooks/metrics
```

**Manually trigger status update:**
```bash
# Check messages in database
# Should have status SENT or DELIVERED
```

---

## 📊 Monitoring

### Check Queue Status
```bash
curl http://localhost:4000/admin/webhooks/metrics
```

### Check Unprocessed Webhooks
```bash
curl http://localhost:4000/admin/webhooks/unprocessed
```

### Check Failed Jobs
```bash
curl http://localhost:4000/admin/webhooks/failed
```

### Replay Failed Webhooks
```bash
curl -X POST http://localhost:4000/admin/webhooks/replay
```

---

## 🚀 Next Steps

### 1. Test Different Scenarios

**Bounce Test:**
- Send to `bounce@simulator.amazonses.com`
- Should receive bounce webhook

**Complaint Test:**
- Send to `complaint@simulator.amazonses.com`
- Should receive complaint webhook

---

### 2. Request Production Access

**When ready for production:**

1. Go to SES Console → **Account dashboard**
2. Click **Request production access**
3. Fill out the form:
   - Use case description
   - How you handle bounces/complaints
   - Expected volume
4. Wait for approval (usually 24-48 hours)

**After approval:**
- Can send to any email address (not just verified)
- Higher sending limits
- Production-ready

---

### 3. Monitor Sender Reputation

- Go to SES Console → **Reputation metrics**
- Keep bounce rate < 5%
- Keep complaint rate < 0.1%
- Monitor daily sending quota

---

## 📝 Quick Reference

### AWS SES Simulator Emails
```
success@simulator.amazonses.com     → Successful delivery
bounce@simulator.amazonses.com      → Hard bounce
ooto@simulator.amazonses.com        → Out of office auto-reply
complaint@simulator.amazonses.com   → Complaint
suppressionlist@simulator.amazonses.com → Suppression list
```

### Environment Variables Checklist
```
✅ AWS_REGION
✅ AWS_ACCESS_KEY_ID
✅ AWS_SECRET_ACCESS_KEY
✅ AWS_SES_FROM_EMAIL
✅ AWS_SES_CONFIGURATION_SET
✅ DATABASE_URL
✅ REDIS_HOST
✅ REDIS_PORT
```

---

## 🎊 You're Ready!

Your email system is now fully configured and tested end-to-end! 🚀

**Happy Emailing!** 📧

