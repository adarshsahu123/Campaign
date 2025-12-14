# Testing Email Replies - replies@viziqo.com

## Step 1: Verify DNS/MX Record

### **Check MX Record:**

```bash
# Using dig (Linux/Mac)
dig MX replies.viziqo.com

# Using nslookup (Windows)
nslookup -type=MX replies.viziqo.com

# Online tools:
# - https://mxtoolbox.com/SuperTool.aspx?action=mx%3areplies.viziqo.com
# - https://dnschecker.org/#MX/replies.viziqo.com
```

**Expected Result:**
```
replies.viziqo.com.    MX    10    mx.sendgrid.net.
```

If you see this, DNS is configured correctly! ✅

---

## Step 2: Send a Test Email

### **Option A: Send from Your Personal Email**

1. Open your email client (Gmail, Outlook, etc.)
2. Compose a new email:
   - **To:** `replies@viziqo.com`
   - **Subject:** `Test Reply`
   - **Body:** `This is a test email to verify replies are working`
3. Click **Send**

### **Option B: Send from Campaign (Better Test)**

1. Create a campaign in your system
2. Send an email to yourself
3. **Reply** to that email (this tests the full flow)
4. The reply should go to `replies@viziqo.com` automatically

---

## Step 3: Check SendGrid Activity Logs

1. Login to [SendGrid Dashboard](https://app.sendgrid.com/)
2. Go to: **Activity** → **All Activity**
3. Filter by: `replies@viziqo.com`
4. You should see:
   - **Processed** (email received by SendGrid)
   - **Delivered** (forwarded to your webhook)

**If you see "Processed" but not "Delivered":**
- Check your webhook URL is correct
- Check your server is accessible
- Check API logs for errors

---

## Step 4: Check API Logs

### **Check HTTP Logs:**

```bash
# In your project directory
tail -f apps/api/logs/http-*.log | grep "sendgrid/inbound"
```

**Expected Log:**
```
[WebhooksController] 📧 Received SendGrid Inbound Parse webhook
[SendGridWebhookService] 📧 Processing inbound email from SendGrid
[SendGridWebhookService] Inbound email from: your-email@example.com, to: replies@viziqo.com
[SendGridWebhookService] ✅ Inbound email processed successfully
```

### **Check Error Logs:**

```bash
tail -f apps/api/logs/error-*.log
```

If there are errors, they'll show here.

---

## Step 5: Check Inbox UI

1. Open your application
2. Go to **Inbox** page
3. Click on **Email** tab
4. You should see:
   - A new conversation with the sender
   - The email content in the message timeline
   - Campaign context (if it was a reply to a campaign)

---

## Step 6: Test Full Flow (Recommended)

### **Complete Test:**

1. **Send Campaign Email:**
   - Create a campaign
   - Send to your email address
   - Verify email has `Reply-To: replies@viziqo.com` header

2. **Reply to Campaign Email:**
   - Open the email in your email client
   - Click "Reply"
   - Send a reply message

3. **Verify in System:**
   - Check SendGrid Activity: Should show "Processed"
   - Check API Logs: Should show webhook received
   - Check Inbox: Should show conversation with reply

---

## Troubleshooting

### **Issue: No webhook received**

**Check 1: DNS Propagation**
```bash
dig MX replies.viziqo.com
# Should return: mx.sendgrid.net
```

**Check 2: SendGrid Configuration**
- Verify Inbound Parse setting is active
- Verify webhook URL is correct
- Check SendGrid Activity logs

**Check 3: Server Accessibility**
```bash
# Test webhook endpoint directly
curl -X POST https://your-domain.com/api/v1/webhooks/sendgrid/inbound \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'
```

**Check 4: Firewall/Security**
- Ensure port 443 (HTTPS) is open
- Check if Cloudflare Tunnel is running (for local dev)

### **Issue: Webhook received but no conversation created**

**Check API Error Logs:**
```bash
tail -f apps/api/logs/error-*.log
```

**Common Issues:**
- Contact not found (check contact lookup logic)
- Workspace context missing (check campaign was sent from system)
- Database errors (check Prisma connection)

### **Issue: Email not reaching SendGrid**

**Check:**
- MX record is correct
- DNS has propagated (can take up to 48 hours)
- Email was actually sent to `replies@viziqo.com`

---

## Quick Test Script

You can also test the webhook endpoint directly:

```bash
# Test webhook endpoint
curl -X POST https://your-domain.com/api/v1/webhooks/sendgrid/inbound \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "from=test@example.com&to=replies@viziqo.com&subject=Test&text=Test message"
```

This simulates what SendGrid sends, but won't create a real conversation (needs proper SendGrid format).

---

## Success Indicators ✅

- ✅ MX record resolves to `mx.sendgrid.net`
- ✅ SendGrid Activity shows "Processed" for test email
- ✅ API logs show webhook received
- ✅ Inbox shows new conversation
- ✅ Conversation has correct sender and content

---

**Need Help?** Check the logs in `apps/api/logs/` for detailed information.

