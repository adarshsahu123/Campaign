# 🔧 SendGrid Configuration - Quick Setup

**You need to add SendGrid configuration to your `.env` file!**

---

## ✅ **Step 1: Locate Your `.env` File**

Your `.env` file should be in the project root:
```
C:\Work\Personal\Learning\Campaign\.env
```

If it doesn't exist, create it.

---

## ✅ **Step 2: Add These Lines to `.env`**

Add or update these environment variables:

```env
# Email Provider (CHANGE THIS!)
EMAIL_PROVIDER="sendgrid"

# SendGrid Configuration (ADD YOUR API KEY!)
SENDGRID_API_KEY="SG.your-sendgrid-api-key-here"
SENDGRID_FROM_EMAIL="patelankit1216@gmail.com"
SENDGRID_FROM_NAME="VIZIQO"
```

---

## ✅ **Step 3: Get Your SendGrid API Key**

### **Option A: If You Already Have SendGrid Account**

1. Login: https://app.sendgrid.com/
2. Go to: **Settings** → **API Keys**
3. Click: **Create API Key**
4. Name: "VIZIQO Production"
5. Permission: **Full Access** (or at least: Mail Send)
6. Copy the key (starts with `SG.`)
7. Paste it in `.env` as `SENDGRID_API_KEY`

### **Option B: If You Need to Sign Up**

1. Go to: https://signup.sendgrid.com/
2. Sign up (FREE account = 100 emails/day)
3. Or choose **Essentials**: $19.95/month (50,000 emails)
4. Verify your email
5. Then follow steps in Option A to get API key

---

## ✅ **Step 4: Verify Your Current `.env`**

Your `.env` file probably looks like this now:

```env
# Current (using SES)
EMAIL_PROVIDER="ses"  # ❌ WRONG
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="..."
AWS_SECRET_ACCESS_KEY="..."
```

**Change it to:**

```env
# Updated (using SendGrid)
EMAIL_PROVIDER="sendgrid"  # ✅ CORRECT

# Add these new lines:
SENDGRID_API_KEY="SG.paste-your-key-here"
SENDGRID_FROM_EMAIL="patelankit1216@gmail.com"
SENDGRID_FROM_NAME="VIZIQO"

# Keep your AWS credentials (for backup/future use)
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="..."
AWS_SECRET_ACCESS_KEY="..."
```

---

## ✅ **Step 5: Restart Your API Server**

After updating `.env`:

```bash
# Stop the server (Ctrl+C in terminal)
# Then restart:
pnpm dev
```

---

## ✅ **Step 6: Verify It's Working**

After restart, you should see in logs:

```
[SendGridProvider] SendGrid provider initialized successfully
[SendGridDomainsService] SendGrid domain service initialized
```

When you send an email, you should see:

```
[SendGridProvider] Email sent successfully to...
```

**NOT:**
```
[SESProvider] Email sent successfully to...  ❌
```

---

## ✅ **Step 7: Test Webhooks**

1. Send a test campaign
2. Check your inbox
3. Open the email
4. Click a link
5. Wait 10-30 seconds
6. Check API logs - you should see:
   ```
   [WebhooksController] Received SendGrid webhook with X event(s)
   [SendGridWebhookService] Processing event: delivered for...
   [SendGridWebhookService] Processing event: open for...
   [SendGridWebhookService] Processing event: click for...
   ```

---

## 🚨 **Current Status**

**Your logs show:**
```
[SESProvider] Email sent successfully to patelankit1216@gmail.com
```

This means you're **still using AWS SES**. SendGrid webhooks can't track SES emails!

**After you add SendGrid config, you'll see:**
```
[SendGridProvider] Email sent successfully to patelankit1216@gmail.com
```

Then webhooks will work! ✅

---

## 📝 **Example Complete `.env` File**

```env
# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/viziqo"

# Redis
REDIS_HOST="localhost"
REDIS_PORT=6379

# API
PORT=4000
NODE_ENV="development"
WEB_URL="http://localhost:3000"

# JWT
JWT_SECRET="your-jwt-secret"
JWT_REFRESH_SECRET="your-refresh-secret"

# ==========================================
# EMAIL PROVIDER - USE SENDGRID!
# ==========================================
EMAIL_PROVIDER="sendgrid"

# SendGrid (Active)
SENDGRID_API_KEY="SG.AbCdEfGhIjKlMnOpQrStUvWxYz123456789"
SENDGRID_FROM_EMAIL="patelankit1216@gmail.com"
SENDGRID_FROM_NAME="VIZIQO"

# AWS SES (Inactive - keep for backup)
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_ACCESS_KEY="..."

# CORS
CORS_ORIGINS="http://localhost:3000"

# Logging
LOG_LEVEL="info"
```

---

## ❓ **Need Help?**

**Don't have SendGrid API key yet?**
1. Sign up: https://signup.sendgrid.com/
2. Takes 5 minutes
3. Free tier available (100 emails/day)

**Can't find your `.env` file?**
- It should be in: `C:\Work\Personal\Learning\Campaign\.env`
- If it doesn't exist, create it manually
- Copy the example above

**Still stuck?**
- Share your `.env` file (WITHOUT the actual API keys!)
- I'll help you fix it

---

**🚀 Once you add the SendGrid key and restart, webhooks will work immediately!**

