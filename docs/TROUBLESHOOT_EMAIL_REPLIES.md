# Troubleshooting Email Replies - Step by Step

## 🔍 **Current Status Check**

Based on your setup:
- ✅ SendGrid Inbound Parse configured: `replies.viziqo.com`
- ✅ MX record added: `replies.viziqo.com MX 10 mx.sendgrid.net`
- ❌ **No webhook requests received** (no logs showing)

---

## 📋 **Step-by-Step Troubleshooting**

### **Step 1: Verify DNS Propagation**

**Check if MX record is live:**

```bash
# Windows PowerShell
nslookup -type=MX replies.viziqo.com

# OR use online tool:
# https://mxtoolbox.com/SuperTool.aspx?action=mx%3areplies.viziqo.com
```

**Expected Result:**
```
replies.viziqo.com    MX    10    mx.sendgrid.net
```

**If NOT showing:**
- Wait longer (can take up to 48 hours)
- Check GoDaddy DNS settings again
- Verify you saved the MX record correctly

---

### **Step 2: Test Webhook URL Accessibility**

**Your webhook URL:**
```
https://liverpool-storage-brass-tremendous.trycloudflare.com/api/v1/webhooks/sendgrid/inbound
```

**Test if it's accessible:**

```bash
# Test with curl
curl -X POST https://liverpool-storage-brass-tremendous.trycloudflare.com/api/v1/webhooks/sendgrid/inbound \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'
```

**Expected Response:**
```json
{"status":"ok"}
```

**If you get an error:**
- Cloudflare Tunnel might be down
- Restart Cloudflare Tunnel
- Check if the tunnel URL changed

---

### **Step 3: Verify Cloudflare Tunnel is Running**

**Check if tunnel is active:**
- Look for Cloudflare Tunnel process running
- The URL should be accessible from outside

**If tunnel is down:**
```bash
# Restart Cloudflare Tunnel
cloudflared tunnel --url http://localhost:4000
```

**Note:** The URL might change when you restart. Update SendGrid if it changes!

---

### **Step 4: Send a Test Email**

**Send email to:**
```
replies@viziqo.com
```

**From any email client:**
- Gmail, Outlook, etc.
- Subject: "Test Reply"
- Body: "Testing email replies"

**Wait 1-2 minutes** for SendGrid to process and forward to your webhook.

---

### **Step 5: Check SendGrid Activity Logs**

1. Go to [SendGrid Dashboard](https://app.sendgrid.com/)
2. Navigate to: **Activity** → **All Activity**
3. Filter by: `replies@viziqo.com` or search for your test email

**What to look for:**

✅ **If you see "Processed":**
- SendGrid received the email ✅
- Check if it shows "Delivered" (webhook called)
- If no "Delivered", webhook URL might be wrong

❌ **If you DON'T see "Processed":**
- Email never reached SendGrid
- Check DNS propagation again
- Verify MX record is correct

---

### **Step 6: Check API Logs**

**Watch for webhook requests:**

```bash
# In your project directory
tail -f apps/api/logs/http-*.log | grep -i "sendgrid"
```

**Or check recent logs:**
```bash
# Windows PowerShell
Get-Content apps/api/logs/http-*.log -Tail 50 | Select-String "sendgrid"
```

**Expected log when webhook is received:**
```
[WebhooksController] 📧 Received SendGrid Inbound Parse webhook
[SendGridWebhookService] 📧 Processing inbound email from SendGrid
```

**If you don't see this:**
- Webhook URL might be wrong
- Server might not be accessible
- SendGrid might not be calling the webhook

---

### **Step 7: Verify SendGrid Configuration**

**Check SendGrid Inbound Parse settings:**

1. Go to: **Settings** → **Inbound Parse**
2. Click on `replies.viziqo.com`
3. Verify:
   - ✅ URL is correct: `https://liverpool-storage-brass-tremendous.trycloudflare.com/api/v1/webhooks/sendgrid/inbound`
   - ✅ "POST the raw, full MIME message" is checked
   - ✅ Status is "Active"

**Common Issues:**
- URL has trailing slash (remove it)
- URL is HTTP instead of HTTPS
- URL is wrong (typo in path)

---

### **Step 8: Test Webhook Manually**

**SendGrid sends data as form-encoded, not JSON. Test with:**

```bash
curl -X POST https://liverpool-storage-brass-tremendous.trycloudflare.com/api/v1/webhooks/sendgrid/inbound \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "from=test@example.com&to=replies@viziqo.com&subject=Test&text=Test message"
```

**Check your API logs** - you should see:
```
[WebhooksController] 📧 Received SendGrid Inbound Parse webhook
```

---

## 🐛 **Common Issues & Fixes**

### **Issue 1: DNS Not Propagated**

**Symptom:** MX record check shows nothing or wrong value

**Fix:**
- Wait up to 48 hours
- Double-check GoDaddy DNS settings
- Verify MX record is exactly: `replies.viziqo.com MX 10 mx.sendgrid.net`

---

### **Issue 2: Cloudflare Tunnel Down**

**Symptom:** Webhook URL returns error or timeout

**Fix:**
```bash
# Restart tunnel
cloudflared tunnel --url http://localhost:4000

# Get new URL and update SendGrid
```

---

### **Issue 3: Wrong Webhook URL**

**Symptom:** SendGrid shows "Processed" but no "Delivered"

**Fix:**
- Verify URL in SendGrid matches exactly: `/api/v1/webhooks/sendgrid/inbound`
- Remove trailing slash if present
- Ensure it's HTTPS (not HTTP)

---

### **Issue 4: Email Not Reaching SendGrid**

**Symptom:** No "Processed" event in SendGrid Activity

**Fix:**
- Check DNS propagation again
- Verify you're sending to `replies@viziqo.com` (not `replies.viziqo.com`)
- Wait for DNS to fully propagate

---

### **Issue 5: Webhook Received But Error**

**Symptom:** Logs show webhook received but error processing

**Fix:**
- Check `apps/api/logs/error-*.log` for details
- Common issues:
  - Contact not found
  - Workspace context missing
  - Database connection error

---

## ✅ **Quick Verification Checklist**

Run through this checklist:

- [ ] DNS MX record resolves: `dig MX replies.viziqo.com` returns `mx.sendgrid.net`
- [ ] Webhook URL is accessible: `curl` test returns `{"status":"ok"}`
- [ ] Cloudflare Tunnel is running
- [ ] SendGrid Inbound Parse is active
- [ ] Test email sent to `replies@viziqo.com`
- [ ] SendGrid Activity shows "Processed"
- [ ] API logs show webhook received
- [ ] No errors in `error-*.log`

---

## 🧪 **Complete Test Flow**

1. **Verify DNS:**
   ```bash
   nslookup -type=MX replies.viziqo.com
   ```

2. **Test Webhook:**
   ```bash
   curl -X POST https://your-tunnel-url/api/v1/webhooks/sendgrid/inbound -H "Content-Type: application/x-www-form-urlencoded" -d "from=test@example.com&to=replies@viziqo.com&subject=Test&text=Test"
   ```

3. **Check Logs:**
   ```bash
   tail -f apps/api/logs/http-*.log | grep sendgrid
   ```

4. **Send Real Email:**
   - Send to `replies@viziqo.com`
   - Check SendGrid Activity
   - Check API logs
   - Check Inbox UI

---

**Still not working?** Share:
1. DNS check result
2. Webhook URL test result
3. SendGrid Activity screenshot
4. Recent API logs

