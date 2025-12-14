# SendGrid Inbound Parse Setup Guide

This guide explains how to configure SendGrid Inbound Parse to receive email replies and create conversations in your inbox.

---

## 📋 **Prerequisites**

- SendGrid account with API access
- Domain verified in SendGrid
- Access to your domain's DNS settings
- Publicly accessible webhook URL (HTTPS required)

---

## 🔧 **Step 1: Configure SendGrid Inbound Parse**

### **1.1 Access Inbound Parse Settings**

1. Login to [SendGrid Dashboard](https://app.sendgrid.com/)
2. Navigate to: **Settings** → **Inbound Parse**
3. Click **"Add Host & URL"** or **"Add Parse Setting"**

### **1.2 Configure Parse Setting**

Fill in the following:

- **Subdomain:** Choose a subdomain (e.g., `replies`, `inbox`, `mail`)
  - This will create: `replies@yourdomain.com`
  - Users will reply to this address

- **Destination URL:** 
  ```
  https://your-domain.com/api/v1/webhooks/sendgrid/inbound
  ```
  - **For local development:** Use ngrok or Cloudflare Tunnel
  - **For production:** Use your actual domain with HTTPS

- **POST the raw, parsed JSON:** ✅ **Enable** (required)
  - This sends the email data as JSON to your webhook

- **Check incoming email for spam:** ✅ **Recommended** (optional)
  - Filters spam before it reaches your system

- **Hostname:** Leave default (SendGrid will set this)

### **1.3 Save Configuration**

Click **"Add"** or **"Save"** to create the parse setting.

---

## 🔧 **Step 2: Configure DNS MX Record**

SendGrid needs an MX record to receive emails for your subdomain.

### **2.1 Get MX Record Details**

After creating the parse setting, SendGrid will show you the MX record details:

```
Type: MX
Host: replies (or your chosen subdomain)
Points to: mx.sendgrid.net
Priority: 10
```

### **2.2 Add MX Record to Your DNS**

1. Login to your domain registrar or DNS provider (e.g., Cloudflare, GoDaddy, Namecheap)
2. Navigate to DNS settings
3. Add a new MX record:
   - **Type:** MX
   - **Name/Host:** `replies` (or your chosen subdomain)
   - **Value/Points to:** `mx.sendgrid.net`
   - **Priority:** `10`
   - **TTL:** `3600` (or default)

### **2.3 Verify DNS Propagation**

Wait for DNS propagation (can take up to 48 hours, usually 1-2 hours):

```bash
# Check MX record
dig MX replies.yourdomain.com

# Should return: mx.sendgrid.net
```

Or use online tools:
- [MXToolbox](https://mxtoolbox.com/)
- [DNS Checker](https://dnschecker.org/)

---

## 🔧 **Step 3: Configure Environment Variables**

Add the Reply-To email address to your environment:

```bash
# .env
SENDGRID_REPLY_TO_EMAIL=replies@yourdomain.com
# OR
SENDGRID_INBOUND_PARSE_EMAIL=replies@yourdomain.com
```

This ensures all outgoing emails have the correct Reply-To header.

---

## 🔧 **Step 4: Test the Setup**

### **4.1 Send a Test Email**

1. Create a campaign in your system
2. Send an email to yourself
3. Check that the email has `Reply-To: replies@yourdomain.com`

### **4.2 Reply to the Email**

1. Open the email in your email client
2. Click "Reply"
3. Send a reply message

### **4.3 Check Webhook Logs**

You should see logs in your API:

```bash
[WebhooksController] 📧 Received SendGrid Inbound Parse webhook
[SendGridWebhookService] 📧 Processing inbound email from SendGrid
[SendGridWebhookService] Inbound email from: sender@example.com, to: replies@yourdomain.com
[SendGridWebhookService] ✅ Inbound email processed successfully
```

### **4.4 Check Inbox**

1. Go to your inbox in the UI
2. Switch to the "Email" tab
3. You should see the conversation with the reply

---

## 🐛 **Troubleshooting**

### **Issue: Replies Not Appearing**

**Check 1: DNS MX Record**
```bash
# Verify MX record exists
dig MX replies.yourdomain.com

# Should return: mx.sendgrid.net with priority 10
```

**Check 2: Webhook URL**
- Ensure URL is publicly accessible (use ngrok for local dev)
- Must be HTTPS (not HTTP)
- No trailing slash: `https://your-domain.com/api/v1/webhooks/sendgrid/inbound`

**Check 3: SendGrid Parse Setting**
- Verify parse setting is active in SendGrid dashboard
- Check that "POST the raw, parsed JSON" is enabled
- Verify destination URL is correct

**Check 4: API Logs**
- Check for webhook requests in your API logs
- Look for errors in `error-*.log` files
- Verify `handleInboundEmail` is being called

### **Issue: "Cannot create contact without workspace context"**

This happens when the system can't find which workspace the reply belongs to.

**Solution:**
- Ensure the original campaign email was sent from your system
- The contact should exist in your database
- Check that `In-Reply-To` header is being set correctly

### **Issue: DNS Not Propagating**

**Solution:**
- Wait up to 48 hours (usually 1-2 hours)
- Clear DNS cache: `ipconfig /flushdns` (Windows) or `sudo dscacheutil -flushcache` (Mac)
- Try different DNS servers (8.8.8.8, 1.1.1.1)

---

## 📝 **For Local Development**

### **Using ngrok:**

```bash
# Install ngrok
npm install -g ngrok

# Start ngrok (in separate terminal)
ngrok http 4000

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
# Use in SendGrid: https://abc123.ngrok.io/api/v1/webhooks/sendgrid/inbound
```

### **Using Cloudflare Tunnel:**

```bash
# Install cloudflared
# Then run:
cloudflared tunnel --url http://localhost:4000

# Use the provided URL in SendGrid
```

---

## ✅ **Verification Checklist**

- [ ] SendGrid Inbound Parse setting created
- [ ] MX record added to DNS
- [ ] DNS propagated (verified with `dig` or online tool)
- [ ] Environment variable `SENDGRID_REPLY_TO_EMAIL` set
- [ ] Webhook URL is publicly accessible (HTTPS)
- [ ] Test email sent with Reply-To header
- [ ] Reply sent and received in inbox
- [ ] API logs show successful webhook processing

---

## 📚 **Additional Resources**

- [SendGrid Inbound Parse Documentation](https://docs.sendgrid.com/for-developers/parsing-email/setting-up-the-inbound-parse-webhook)
- [SendGrid MX Record Setup](https://docs.sendgrid.com/for-developers/parsing-email/setting-up-the-inbound-parse-webhook#step-2-set-up-your-dns)
- [SendGrid Webhook Events](https://docs.sendgrid.com/for-developers/parsing-email/inbound-email-webhook)

---

**Need Help?** Check the API logs in `apps/api/logs/` for detailed error messages.

