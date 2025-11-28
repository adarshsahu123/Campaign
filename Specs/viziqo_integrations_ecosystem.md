# VIZIQO – Integrations & Ecosystem Specification

_Last updated: 28 Nov 2025_

This document defines all external integrations that VIZIQO supports, ensuring seamless data flow across commerce platforms, CRMs, payment gateways, and custom apps.

---

# 1) Overview
Integrations are core to VIZIQO’s ecosystem strategy. They enable automation, personalization, and real-time messaging.

VIZIQO supports 6 major integration categories:
1. **Commerce Platforms (Shopify, WooCommerce, Magento)**
2. **CRMs (Zoho CRM, Salesforce later)**
3. **Payment Gateways (Razorpay)**
4. **Productivity (Google Sheets)**
5. **Tracking (Web SDK)**
6. **Custom Apps (Event API + Webhooks)**

---

# 2) Shopify Integration
A first-class app in the Shopify App Store.

## 2.1 Data Synced
- Customers (name, email, phone)
- Orders (created, fulfilled, cancelled)
- Abandoned checkouts
- Tags & metafields

## 2.2 Sync Frequency
- Real-time via Shopify Webhooks
- Historical sync on install

## 2.3 Automation Triggers
- order_created
- checkout_abandoned
- order_fulfilled
- refund_processed

## 2.4 Use Cases
- Order confirmation via WA/SMS
- Abandoned cart recovery
- Repeat purchase nudges
- Review request flows

## 2.5 Authentication
- OAuth app
- Scoped permissions (read_customers, read_orders)

---

# 3) WooCommerce Integration
WordPress plugin connecting store → VIZIQO.

## 3.1 Data Synced
- Customers
- Orders
- Cart abandoned events (via plugin script)

## 3.2 Use Cases
- COD confirmation flows
- Delivery update messaging
- WA/SMS offers for repeat customers

---

# 4) Razorpay Integration
For payment events + automation.

## 4.1 Events Supported
- payment.captured
- payment.failed
- order.paid
- refund.processed
- subscription.charged

## 4.2 Use Cases
- Send invoice receipt via WhatsApp
- Payment failure alerts
- Subscription renewal reminders
- Failed payment recovery flows

## 4.3 Security
- Verify webhook signatures
- HMAC using Razorpay secret

---

# 5) Zoho CRM Integration
Lightweight two-way sync.

## 5.1 Data Synced
- Leads → Contacts
- Deals → Custom fields or tags
- Stage changes → automation triggers

## 5.2 Sync Modes
- Polling (initial)
- Real-time via Zoho Notification APIs (phase 2)

---

# 6) Google Sheets Sync
Simple, powerful integration for small businesses.

## 6.1 Features
- Pull contacts from a specific sheet range
- Auto-refresh daily/hourly
- Push campaign results (optional)

## 6.2 Use Cases
- Lead lists maintained by sales
- Students list for institutes
- Event registration lists

---

# 7) Web Tracking SDK
JavaScript tracking library for websites.

## 7.1 Events Captured
- page_view
- product_view
- add_to_cart
- purchase
- form_submit
- button_click

## 7.2 Uses
- Build behavior-based segments
- Trigger automations
- Track attribution

## 7.3 Implementation
```html
<script src="https://cdn.viziqo.com/sdk.js"></script>
<script>
  VIZI.init({ workspace: "abc123", session: true })
  VIZI.track("page_view")
</script>
```

---

# 8) Server-Side Event API
For custom backend integrations.

## 8.1 Endpoint
POST `/events/custom`

## 8.2 Payload
```json
{
  "event": "order_delivered",
  "contactId": "ct_123",
  "properties": {
    "orderId": "ORD9981",
    "amount": 1500
  }
}
```

## 8.3 Use Cases
- ERP → VIZIQO automation
- Custom checkout flows
- Logistics updates (delivered, shipped)

---

# 9) Webhooks (Outbound)
Tenants can subscribe to events.

## 9.1 Events
- contact.created
- message.delivered
- wa.reply
- form.submitted
- automation.node_completed

## 9.2 Security
- HMAC signature header
- Retry with exponential backoff

---

# 10) Calendar Integrations (Future)
- Google Calendar / Outlook → appointment reminders
- Healthcare, coaching, consultancy sectors

---

# 11) Integration Management UI
- Connected apps list
- Reconnect/refresh tokens
- Event log viewer
- Debug panel

---

# 12) Failures & Retries
- All integrations use standardized retry policy
- Automatic disable on repeated failures
- Notifications to workspace owners

---

# 13) Compliance & Privacy
- OAuth tokens encrypted at rest
- Least-privilege scopes
- User consent for tracking SDK

---

# 14) Testing Strategy
- Sandbox stores for Shopify/WooCommerce
- Razorpay test mode
- Mock servers for Zoho
- SDK test site

---

**End of Integrations & Ecosystem Spec**