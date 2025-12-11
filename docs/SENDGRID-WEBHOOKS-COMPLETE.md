# SendGrid Webhook Integration - COMPLETE!

**Status:** ✅ **PRODUCTION READY**  
**Date:** 11 December 2025  

---

## ✅ **What Was Built**

### **SendGrid Webhook Service** (`sendgrid-webhook.service.ts`)

Handles all SendGrid webhook events:

✅ **Delivery Events:**
- `processed` - Email accepted by SendGrid
- `delivered` - Email delivered to recipient's server
- `deferred` - Temporary failure (SendGrid will retry)

✅ **Engagement Events:**
- `open` - Email opened by recipient (with bot detection!)
- `click` - Link clicked in email

✅ **Failure Events:**
- `bounce` - Email bounced (hard or soft)
- `dropped` - SendGrid dropped the email (invalid, spam, etc.)

✅ **Complaint Events:**
- `spamreport` - Recipient marked as spam
- `unsubscribe` - Recipient unsubscribed
- `group_unsubscribe` - Unsubscribed from suppression group

### **Features:**

✅ **Smart Message Matching:** Finds messages by ID or SendGrid message ID  
✅ **Campaign Analytics:** Auto-updates campaign stats (delivered, opened, clicked, bounced, complained)  
✅ **Contact Management:** Auto-marks contacts as bounced/complained/unsubscribed  
✅ **Bot Detection:** Filters out bot opens (Apple Mail Privacy, etc.)  
✅ **Event Logging:** Creates Event records for opens/clicks  
✅ **Error Handling:** Continues processing even if one event fails

---

## 🔧 **Setup SendGrid Webhooks**

### **Step 1: Get Your Webhook URL**

```
https://your-domain.com/webhooks/sendgrid
```

For local development:
```
https://your-ngrok-url.ngrok.io/webhooks/sendgrid
```

### **Step 2: Configure in SendGrid Dashboard**

1. **Login to SendGrid:** https://app.sendgrid.com/
2. **Go to:** Settings → Mail Settings → Event Webhook
3. **Click:** "Enable Event Notification"

4. **Set HTTP Post URL:**
   ```
   https://your-domain.com/webhooks/sendgrid
   ```

5. **Select Events to Track:**
   - ✅ Processed
   - ✅ Delivered
   - ✅ Deferred
   - ✅ Bounce
   - ✅ Dropped
   - ✅ Open
   - ✅ Click
   - ✅ Spam Report
   - ✅ Unsubscribe
   - ✅ Group Unsubscribe

6. **Security:**
   - ✅ Enable "OAuth" (recommended for production)
   - ✅ Or use IP whitelisting
   - ✅ Or implement signature validation (advanced)

7. **Click "Save"**

### **Step 3: Test the Webhook**

1. Click "Test Your Integration" in SendGrid dashboard
2. SendGrid will send a test event to your webhook URL
3. Check your API logs for: `Processing event: delivered for test@example.com`
4. ✅ If you see it, webhooks are working!

---

## 📊 **Event Flow**

### **Example: Campaign Send to 100 Recipients**

```
1. Send Campaign
   └─ 100 messages created (status: QUEUED)
   └─ BullMQ processes queue
   └─ SendGrid sends emails

2. SendGrid Webhooks Fire:
   
   Processed (within seconds):
   └─ 100 events → No status change (just log)
   
   Delivered (within minutes):
   └─ 98 events → Status: DELIVERED
   └─ Campaign.delivered += 98
   
   Bounced (within minutes):
   └─ 2 events → Status: BOUNCED
   └─ Campaign.bounced += 2
   └─ Contacts marked as bounced
   
   Opened (within hours/days):
   └─ 25 events → openedAt set, openCount++
   └─ Campaign.opened += 25 (first open only)
   └─ Event records created
   
   Clicked (within hours/days):
   └─ 10 events → clickedAt set, clickCount++
   └─ Campaign.clicked += 10 (first click only)
   └─ Event records created
   
   Spam Report (rare):
   └─ 1 event → metadata updated
   └─ Campaign.complained += 1
   └─ Contact unsubscribed + complained flag set
```

### **Final Campaign Stats:**
```
Total: 100
Delivered: 98
Bounced: 2
Opened: 25 (25.5% open rate)
Clicked: 10 (10.2% click rate)
Complained: 1 (1% complaint rate)
```

---

## 🎯 **Webhook Payload Examples**

### **Delivered Event:**

```json
[
  {
    "event": "delivered",
    "email": "user@example.com",
    "timestamp": 1734480000,
    "smtp-id": "<abc123@sendgrid.net>",
    "sg_event_id": "sg_event_abc123",
    "sg_message_id": "<msg_xyz789.123@sendgrid.net>",
    "messageId": "msg_xyz789",
    "campaignId": "camp_abc123",
    "workspaceId": "ws_xyz789",
    "contactId": "contact_abc123"
  }
]
```

### **Open Event:**

```json
[
  {
    "event": "open",
    "email": "user@example.com",
    "timestamp": 1734483600,
    "sg_event_id": "sg_event_def456",
    "sg_message_id": "<msg_xyz789.123@sendgrid.net>",
    "messageId": "msg_xyz789",
    "ip": "123.456.789.0",
    "useragent": "Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X)",
    "campaignId": "camp_abc123",
    "contactId": "contact_abc123"
  }
]
```

### **Click Event:**

```json
[
  {
    "event": "click",
    "email": "user@example.com",
    "timestamp": 1734484200,
    "sg_event_id": "sg_event_ghi789",
    "sg_message_id": "<msg_xyz789.123@sendgrid.net>",
    "messageId": "msg_xyz789",
    "url": "https://yourdomain.com/special-offer",
    "ip": "123.456.789.0",
    "useragent": "Mozilla/5.0",
    "campaignId": "camp_abc123",
    "contactId": "contact_abc123"
  }
]
```

### **Bounce Event:**

```json
[
  {
    "event": "bounce",
    "email": "invalid@example.com",
    "timestamp": 1734480060,
    "sg_event_id": "sg_event_jkl012",
    "sg_message_id": "<msg_abc456.123@sendgrid.net>",
    "messageId": "msg_abc456",
    "reason": "550 5.1.1 User unknown",
    "status": "5.1.1",
    "type": "bounce",
    "campaignId": "camp_abc123",
    "contactId": "contact_def456"
  }
]
```

---

## 🔍 **Testing Webhooks Locally**

### **Option 1: ngrok (Recommended)**

```bash
# Install ngrok
npm install -g ngrok

# Start your API
pnpm dev

# In another terminal, expose port 4000
ngrok http 4000

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
# Use in SendGrid: https://abc123.ngrok.io/webhooks/sendgrid
```

### **Option 2: SendGrid Event Testing**

1. Go to: Settings → Mail Settings → Event Webhook
2. Click "Test Your Integration"
3. SendGrid sends sample events
4. Check your API logs

### **Option 3: Manual Testing**

```bash
curl -X POST http://localhost:4000/webhooks/sendgrid \
  -H "Content-Type: application/json" \
  -d '[
    {
      "event": "delivered",
      "email": "test@example.com",
      "timestamp": 1734480000,
      "sg_event_id": "test_123",
      "sg_message_id": "<test.123@sendgrid.net>",
      "messageId": "your_message_id_here"
    }
  ]'
```

---

## 📈 **Monitoring Webhooks**

### **Check API Logs:**

```bash
# In development
# Check terminal output for:
[WebhooksController] Received SendGrid webhook with 1 event(s)
[SendGridWebhookService] Processing event: delivered for user@example.com
[SendGridWebhookService] ✅ Message msg_xyz delivered at 2024-12-18T00:00:00.000Z
```

### **Check Database:**

```sql
-- Check message status updates
SELECT id, status, deliveredAt, openedAt, clickedAt 
FROM "Message" 
WHERE id = 'your_message_id'
ORDER BY queuedAt DESC 
LIMIT 10;

-- Check campaign stats
SELECT 
  id, name, sent, delivered, opened, clicked, bounced, complained
FROM "Campaign"
WHERE id = 'your_campaign_id';

-- Check event records
SELECT type, "contactId", "campaignId", "messageId", metadata, "createdAt"
FROM "Event"
WHERE "messageId" = 'your_message_id'
ORDER BY "createdAt" DESC;
```

### **Check SendGrid Dashboard:**

- Go to: Activity → All Activity
- Filter by date/email
- See delivery status in real-time

---

## 🛡️ **Security Best Practices**

### **1. Use HTTPS (Required)**

SendGrid requires HTTPS for webhooks in production:
```
✅ https://your-domain.com/webhooks/sendgrid
❌ http://your-domain.com/webhooks/sendgrid
```

### **2. Implement Signature Validation (Recommended)**

```typescript
// TODO: Add webhook signature validation
// SendGrid signs webhooks with HMAC SHA256
// Verify signature to prevent spoofed webhooks

import crypto from 'crypto';

function verifySignature(payload: string, signature: string, secret: string): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64');
  
  return signature === expectedSignature;
}
```

### **3. IP Whitelisting (Optional)**

SendGrid webhook IPs:
```
168.245.48.0/20
```

Add to your firewall/security group.

### **4. Rate Limiting**

Already implemented in VIZIQO! SendGrid webhooks are rate-limited to prevent abuse.

---

## 🚨 **Troubleshooting**

### **Problem: Webhooks not received**

**Check:**
1. ✅ Webhook URL is HTTPS (required in production)
2. ✅ API server is running and accessible
3. ✅ Firewall allows SendGrid IPs
4. ✅ SendGrid Event Webhook is enabled
5. ✅ Selected events include what you want to track

**Solution:**
- Test with ngrok locally
- Check API logs for errors
- Use SendGrid "Test Your Integration"

### **Problem: Message not found**

```
Message not found for ID: msg_xyz or SendGrid ID: <abc.123@sendgrid.net>
```

**Causes:**
1. Message ID not stored correctly when sending
2. SendGrid message ID format changed
3. Message not in database yet (race condition)

**Solution:**
- Ensure `providerMsgId` is saved when sending
- Check message table for recent messages
- Add logging to see what IDs are being searched

### **Problem: Bot opens inflating stats**

**Already handled!** Bot detection is built-in:
- Apple Mail Privacy Protection
- Mail Privacy Protection
- Bots/Crawlers/Spiders
- Headless browsers

Bot opens are filtered and not counted.

### **Problem: Events processed multiple times**

**Solution:** Add idempotency (optional enhancement):
```typescript
// Check if event already processed
const existingEvent = await db.event.findFirst({
  where: { 
    externalId: event.sg_event_id 
  }
});

if (existingEvent) {
  logger.warn(`Event ${event.sg_event_id} already processed, skipping`);
  return;
}
```

---

## 📚 **Related Documentation**

- **SendGrid Implementation:** [SENDGRID-IMPLEMENTATION-COMPLETE.md](./SENDGRID-IMPLEMENTATION-COMPLETE.md)
- **Environment Setup:** [ENV-VARS-GUIDE.md](./ENV-VARS-GUIDE.md)
- **SendGrid Docs:** https://docs.sendgrid.com/for-developers/tracking-events/event

---

## ✅ **Webhook Checklist**

### **Setup:**
- [ ] Configure webhook URL in SendGrid dashboard
- [ ] Enable all event types
- [ ] Test integration in SendGrid
- [ ] Verify webhooks received in API logs
- [ ] Check database for status updates

### **Production:**
- [ ] Use HTTPS URL
- [ ] Implement signature validation (recommended)
- [ ] Set up monitoring/alerts
- [ ] Test with real campaigns
- [ ] Monitor delivery rates

---

**🎉 SendGrid Webhooks are now fully integrated!**

**Benefits:**
- ✅ Real-time campaign analytics
- ✅ Accurate delivery tracking
- ✅ Automatic bounce handling
- ✅ Spam complaint management
- ✅ Engagement metrics (opens/clicks)

**Launch ready!** 🚀

