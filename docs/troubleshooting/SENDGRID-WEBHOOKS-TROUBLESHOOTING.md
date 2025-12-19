# SendGrid Webhooks Troubleshooting Guide

**Problem:** Test events work, but real events are not being received.

---

## ✅ **Step 1: Check Your Webhook URL**

### **Is Your Server Publicly Accessible?**

**For Local Development:**
```bash
# ❌ This won't work (localhost not accessible from SendGrid)
http://localhost:4000/webhooks/sendgrid

# ✅ Use ngrok to expose local server
ngrok http 4000

# Then use the ngrok URL in SendGrid:
https://abc123.ngrok.io/webhooks/sendgrid
```

**For Production:**
```bash
# ✅ Must be HTTPS (SendGrid requires it)
https://api.yourdomain.com/webhooks/sendgrid

# ❌ HTTP won't work in production
http://api.yourdomain.com/webhooks/sendgrid
```

### **Test Your URL:**

```bash
# Test from outside your network
curl -X POST https://your-url/webhooks/sendgrid \
  -H "Content-Type: application/json" \
  -d '[{"event":"test","email":"test@example.com"}]'

# Should return: {"status":"ok","processed":1}
```

---

## ✅ **Step 2: Verify SendGrid Configuration**

### **Go to SendGrid Dashboard:**
1. Login: https://app.sendgrid.com/
2. Go to: **Settings** → **Mail Settings** → **Event Webhook**

### **Check These Settings:**

#### **1. Event Notification Enabled:**
```
[ ✓ ] Event Notification Status: ON
```

#### **2. HTTP Post URL:**
```
✅ Correct: https://your-domain.com/webhooks/sendgrid
❌ Wrong: http://localhost:4000/webhooks/sendgrid
❌ Wrong: https://your-domain.com/webhooks/sendgrid/ (trailing slash)
```

#### **3. Events Selected:**
Make sure these are checked:
```
[ ✓ ] Processed
[ ✓ ] Delivered
[ ✓ ] Deferred
[ ✓ ] Bounce
[ ✓ ] Dropped
[ ✓ ] Open
[ ✓ ] Click
[ ✓ ] Spam Report
[ ✓ ] Unsubscribe
[ ✓ ] Group Unsubscribe
[ ✓ ] Group Resubscribe
```

#### **4. Authorization Method:**
```
None (for now - add later for security)
```

---

## ✅ **Step 3: Send a Real Email & Track It**

### **Send Test Email via VIZIQO:**

1. Go to Campaign Builder
2. Create simple campaign
3. Send test email to yourself
4. **Important:** Make sure you're using SendGrid provider!

### **Check SendGrid Activity:**

1. Go to: **Activity** → **All Activity**
2. Filter by your email address
3. You should see:
   - **Processed** (immediately)
   - **Delivered** (within seconds/minutes)
   - **Open** (when you open the email)
   - **Click** (when you click a link)

### **Check Your API Logs:**

You should see logs like:
```bash
[WebhooksController] Received SendGrid webhook with 1 event(s)
[SendGridWebhookService] Processing event: delivered for your-email@example.com
[SendGridWebhookService] ✅ Message msg_xyz delivered at 2024-12-11T...
```

**If you don't see these logs, webhooks aren't reaching your server.**

---

## ✅ **Step 4: Common Issues & Fixes**

### **Issue 1: Using localhost URL**

**Problem:**
```
Webhook URL: http://localhost:4000/webhooks/sendgrid
Result: SendGrid can't reach it (not public)
```

**Solution:**
```bash
# Install ngrok
npm install -g ngrok

# Start ngrok (in separate terminal)
ngrok http 4000

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
# Update SendGrid webhook URL to: https://abc123.ngrok.io/webhooks/sendgrid
```

### **Issue 2: Using HTTP instead of HTTPS**

**Problem:**
```
Webhook URL: http://api.yourdomain.com/webhooks/sendgrid
Result: SendGrid requires HTTPS in production
```

**Solution:**
```
✅ Use HTTPS: https://api.yourdomain.com/webhooks/sendgrid
✅ Get SSL certificate (Let's Encrypt, Cloudflare, etc.)
```

### **Issue 3: Firewall Blocking SendGrid**

**Problem:**
```
SendGrid can't reach your server (firewall/security group blocking)
```

**Solution:**
```bash
# Whitelist SendGrid IPs in your firewall:
168.245.48.0/20

# Or allow all HTTPS traffic (port 443)
```

### **Issue 4: Wrong Endpoint Path**

**Problem:**
```
Webhook URL: https://api.yourdomain.com/api/webhooks/sendgrid
Result: 404 Not Found (double /api prefix)
```

**Solution:**
```bash
# NestJS already adds /api prefix globally
✅ Correct: https://api.yourdomain.com/webhooks/sendgrid
❌ Wrong: https://api.yourdomain.com/api/webhooks/sendgrid
```

### **Issue 5: Events Not Enabled**

**Problem:**
```
Delivered events working, but no Open/Click events
```

**Solution:**
```
1. Check "Open" and "Click" are selected in SendGrid Event Webhook
2. Make sure Click Tracking is enabled:
   Settings → Tracking → Click Tracking → ON
3. Make sure Open Tracking is enabled:
   Settings → Tracking → Open Tracking → ON
```

---

## ✅ **Step 5: Test with Real Email**

### **Full Test Flow:**

1. **Send Email:**
```bash
# Via VIZIQO campaign builder
# Or via API:
curl -X POST http://localhost:4000/campaigns/test-email \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "your-email@example.com",
    "subject": "Webhook Test",
    "content": "<h1>Test</h1><a href=\"https://example.com\">Click me</a>"
  }'
```

2. **Check SendGrid Activity:**
   - Go to: https://app.sendgrid.com/activity
   - Find your email
   - Should show: Processed → Delivered

3. **Open Email:**
   - Check your inbox
   - Open the email
   - Wait 10-30 seconds

4. **Check API Logs:**
   - Should see: "Processing event: open for your-email@example.com"

5. **Click Link:**
   - Click link in email
   - Wait 10-30 seconds

6. **Check API Logs:**
   - Should see: "Processing event: click for your-email@example.com"

---

## ✅ **Step 6: Debug with Logs**

### **Add Extra Logging:**

Add this to `webhooks.controller.ts` temporarily:

```typescript
@Post('sendgrid')
@HttpCode(HttpStatus.OK)
async handleSendGridWebhook(@Body() payload: any[], @Headers() headers: any) {
  // Log everything for debugging
  this.logger.log('=== SENDGRID WEBHOOK RECEIVED ===');
  this.logger.log(`Payload: ${JSON.stringify(payload, null, 2)}`);
  this.logger.log(`Headers: ${JSON.stringify(headers, null, 2)}`);
  this.logger.log('===================================');
  
  // ... rest of handler
}
```

This will show you:
- If webhooks are reaching your server
- What payload SendGrid is sending
- Any headers being sent

---

## ✅ **Step 7: Check Database**

### **Verify Message IDs Are Stored:**

```sql
-- Check recent messages
SELECT 
  id, 
  "providerMsgId", 
  status, 
  "to", 
  subject,
  "deliveredAt",
  "openedAt",
  "clickedAt"
FROM "Message"
ORDER BY "queuedAt" DESC
LIMIT 10;
```

**Important:** `providerMsgId` must be set when sending, otherwise webhooks can't find the message!

### **Verify Events Are Created:**

```sql
-- Check event records
SELECT 
  type, 
  "contactId", 
  "campaignId", 
  "messageId", 
  metadata,
  "createdAt"
FROM "Event"
ORDER BY "createdAt" DESC
LIMIT 20;
```

---

## ✅ **Step 8: SendGrid Webhook Test Tool**

### **Use SendGrid's Built-in Tester:**

1. Go to: Settings → Mail Settings → Event Webhook
2. Click: **"Test Your Integration"**
3. SendGrid sends sample events to your webhook
4. Check your API logs

**If test events work but real events don't:**
- ✅ Your webhook endpoint is correct
- ✅ Your server is reachable
- ❌ Real emails might not be generating events

---

## 🔍 **Quick Diagnostic Checklist**

### **Is Your Webhook URL Public?**
```bash
# Test from external service
curl -X POST https://your-url/webhooks/sendgrid \
  -H "Content-Type: application/json" \
  -d '[{"event":"test"}]'

# Should return 200 OK
```
- [ ] ✅ Yes, I can reach it from outside
- [ ] ❌ No, it's localhost (use ngrok!)

### **Is Webhook Enabled in SendGrid?**
- [ ] ✅ Event Notification Status: ON
- [ ] ✅ HTTP Post URL is correct
- [ ] ✅ Events are selected
- [ ] ❌ Not configured yet

### **Are You Sending Emails with SendGrid?**
```bash
# Check your .env
EMAIL_PROVIDER="sendgrid"  # Must be sendgrid, not "ses"
SENDGRID_API_KEY="SG...."  # Must be set
```
- [ ] ✅ Using SendGrid provider
- [ ] ❌ Still using SES

### **Are Tracking Settings Enabled?**
- [ ] ✅ Click Tracking: ON
- [ ] ✅ Open Tracking: ON
- [ ] ❌ Not checked yet

### **Can You See Events in SendGrid Activity?**
- [ ] ✅ Yes, events show up in Activity tab
- [ ] ❌ No events in Activity tab

---

## 🎯 **Most Common Solution**

**90% of the time, the issue is:**

### **Using localhost URL instead of public URL**

```bash
# ❌ Won't work
http://localhost:4000/webhooks/sendgrid

# ✅ Use ngrok for local development
ngrok http 4000
# Then use: https://abc123.ngrok.io/webhooks/sendgrid

# ✅ Or use production URL
https://api.yourdomain.com/webhooks/sendgrid
```

---

## 📞 **Still Not Working?**

### **Share This Info for Debugging:**

1. **Webhook URL you're using:**
   ```
   https://your-url-here/webhooks/sendgrid
   ```

2. **Can you curl it successfully?**
   ```bash
   curl -X POST https://your-url/webhooks/sendgrid \
     -H "Content-Type: application/json" \
     -d '[{"event":"test","email":"test@test.com"}]'
   ```

3. **SendGrid Event Webhook Status:**
   - Screenshot of Settings → Mail Settings → Event Webhook

4. **SendGrid Activity:**
   - Do events show up in Activity tab?

5. **API Logs:**
   - Any logs when you send email?
   - Any logs when webhook should fire?

6. **Environment:**
   - Local (ngrok) or Production?
   - HTTP or HTTPS?

---

**Let me know which step you're stuck on and I'll help you fix it!** 🚀

