# 📋 Current Webhook Providers - Quick Reference

**Last Updated:** December 2025

---

## ✅ **Active Providers**

### **1. SendGrid (Email)** ✅
- **Status:** Active
- **Webhook Endpoint:** `/api/v1/webhooks/sendgrid`
- **Retry Policy:** Automatic retries for hours with exponential backoff
- **Dashboard:** https://app.sendgrid.com/activity
- **Documentation:** https://docs.sendgrid.com/for-developers/tracking-events/event

**Webhook Events:**
- `processed` - Email received by SendGrid
- `delivered` - Email delivered to recipient
- `open` - Email opened
- `click` - Link clicked
- `bounce` - Email bounced
- `spamreport` - Marked as spam
- `unsubscribe` - Unsubscribed

**Recovery:**
- SendGrid automatically retries failed webhooks
- Check dashboard for delivery events
- Query events via API if needed

---

### **2. Meta WhatsApp (WhatsApp)** ✅
- **Status:** Active
- **Webhook Endpoint:** `/api/v1/webhooks/meta/whatsapp`
- **Retry Policy:** Automatic retries for hours with exponential backoff
- **Dashboard:** Meta Business Manager
- **Documentation:** https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks

**Webhook Events:**
- `messages` - Message status updates
- `message_status` - Delivery status (sent, delivered, read, failed)
- `message_template_status_update` - Template approval status

**Recovery:**
- Meta automatically retries failed webhooks
- Check Meta Business Manager for webhook delivery
- Query message status via Graph API if needed

---

## ❌ **Inactive Providers**

### **MSG91 (SMS)** ❌
- **Status:** Not in use
- **Note:** If you add SMS providers later, configure webhooks accordingly

---

## 🔧 **Configuration**

### **SendGrid Webhook Setup:**
1. Go to SendGrid Dashboard → Settings → Mail Settings → Event Webhook
2. Add webhook URL: `https://your-domain.com/api/v1/webhooks/sendgrid`
3. Select events to track (delivered, opened, clicked, bounce, etc.)
4. Save configuration

### **Meta WhatsApp Webhook Setup:**
1. Go to Meta Business Manager → WhatsApp → Configuration
2. Add webhook URL: `https://your-domain.com/api/v1/webhooks/meta/whatsapp`
3. Verify webhook token
4. Subscribe to events (messages, message_status)
5. Save configuration

---

## 📊 **Monitoring**

### **SendGrid:**
- Dashboard: https://app.sendgrid.com/activity
- API: `GET /v3/messages` (requires API key)
- Webhook delivery logs available in dashboard

### **Meta:**
- Dashboard: Meta Business Manager → WhatsApp → Webhooks
- Graph API: Query message status if needed
- Webhook delivery status visible in dashboard

---

## 🚨 **Troubleshooting**

### **SendGrid Webhooks Not Arriving:**
1. Check webhook URL is correct and accessible
2. Verify webhook is enabled in SendGrid dashboard
3. Check webhook delivery logs in SendGrid
4. Ensure endpoint responds with 200 OK quickly (< 50ms)

### **Meta Webhooks Not Arriving:**
1. Verify webhook token matches configuration
2. Check webhook subscription status in Meta Business Manager
3. Ensure endpoint responds with 200 OK quickly (< 50ms)
4. Check Meta webhook delivery logs

---

## 📚 **Related Documentation**

- `docs/WEBHOOK-DOWNTIME-PROTECTION.md` - Disaster recovery guide
- `docs/reference/WEBHOOK-IMPROVEMENTS.md` - Webhook improvements
- `apps/api/src/modules/messaging/webhooks/` - Webhook implementation

