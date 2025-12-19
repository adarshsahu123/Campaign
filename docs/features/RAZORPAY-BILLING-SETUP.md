# Razorpay Billing Setup Guide

_Last updated: December 2024_

This guide covers setting up Razorpay billing for VIZIQO, optimized for Indian businesses.

---

## 📋 Prerequisites

1. **Razorpay Account** - Sign up at [razorpay.com](https://razorpay.com)
2. **KYC Verification** - Complete business KYC in Razorpay dashboard
3. **API Keys** - Get your Razorpay API keys

---

## 🔧 Environment Variables

Add these to your `.env` file:

```bash
# Razorpay Configuration
RAZORPAY_KEY_ID=rzp_test_... # Your Razorpay key ID
RAZORPAY_KEY_SECRET=... # Your Razorpay key secret
RAZORPAY_WEBHOOK_SECRET=... # Webhook signing secret (get from Razorpay dashboard)
```

### Getting Your Razorpay Keys

1. **Key ID & Secret:**
   - Go to [Razorpay Dashboard](https://dashboard.razorpay.com)
   - Navigate to **Settings** → **API Keys**
   - Click **Generate Test Key** (for testing) or use **Live Keys** (for production)
   - Copy your **Key ID** (starts with `rzp_test_` or `rzp_live_`)
   - Copy your **Key Secret**

2. **Webhook Secret:**
   - Go to **Settings** → **Webhooks**
   - Click **Add New Webhook**
   - URL: `https://your-domain.com/api/v1/billing/webhook`
   - Select events:
     - `subscription.activated`
     - `subscription.charged`
     - `subscription.halted`
     - `subscription.cancelled`
     - `payment.captured`
     - `payment.failed`
     - `invoice.paid`
   - Copy the **Webhook Secret**

---

## 🛠️ Razorpay Plans Setup

### Step 1: Create Plans in Razorpay Dashboard

1. Go to **Subscriptions** → **Plans** in Razorpay Dashboard
2. Create plans for each tier:

#### Starter Plan
- **Name:** Starter
- **Amount:** ₹2,900 (₹29/month)
- **Billing Period:** Monthly
- **Copy the Plan ID** (starts with `plan_`)

#### Pro Plan
- **Name:** Pro
- **Amount:** ₹9,900 (₹99/month)
- **Billing Period:** Monthly
- **Copy the Plan ID**

#### Agency Plan
- **Name:** Agency
- **Amount:** ₹29,900 (₹299/month)
- **Billing Period:** Monthly
- **Copy the Plan ID**

### Step 2: Update Plan IDs in Code

Edit `apps/api/src/modules/billing/razorpay.service.ts`:

```typescript
private getPlanFromPlanId(planId: string): PlanTier {
  const planIdToPlan: Record<string, PlanTier> = {
    'plan_YOUR_STARTER_PLAN_ID': PlanTier.STARTER,
    'plan_YOUR_PRO_PLAN_ID': PlanTier.PRO,
    'plan_YOUR_AGENCY_PLAN_ID': PlanTier.AGENCY,
  };
  return planIdToPlan[planId] || PlanTier.TRIAL;
}
```

---

## 🧪 Testing

### Test Mode

1. Use **Test Mode** keys (start with `rzp_test_`)
2. Use Razorpay test cards:
   - **Success:** `4111 1111 1111 1111`
   - **Decline:** `4000 0000 0000 0002`
   - **3D Secure:** `4012 0000 0000 0007`
   - Any future expiry date, any CVV

### Testing Webhooks Locally

Use Razorpay webhook testing:

1. Go to **Settings** → **Webhooks** in Razorpay Dashboard
2. Click on your webhook endpoint
3. Use **Send Test Webhook** to test events

---

## 📡 Webhook Endpoint

The webhook endpoint is available at:
```
POST /api/v1/billing/webhook
```

**Headers Required:**
- `x-razorpay-signature` - Webhook signature for verification

---

## 💳 Frontend Integration

### Razorpay Checkout

```typescript
// Install Razorpay Checkout script
// <script src="https://checkout.razorpay.com/v1/checkout.js"></script>

const options = {
  key: 'YOUR_RAZORPAY_KEY_ID', // From API response
  subscription_id: subscriptionId, // From API
  name: 'VIZIQO',
  description: 'Subscription Payment',
  handler: function (response) {
    // Payment successful
    console.log(response);
    // Redirect to success page
  },
  prefill: {
    name: user.name,
    email: user.email,
    contact: user.phone,
  },
  theme: {
    color: '#3399cc',
  },
};

const rzp = new Razorpay(options);
rzp.open();
```

---

## 🔐 Security

1. **Always verify webhook signatures** - The service automatically verifies signatures
2. **Use HTTPS in production** - Razorpay requires HTTPS for webhooks
3. **Keep webhook secret secure** - Never commit to version control
4. **Use environment variables** - Store keys in `.env` files

---

## 📝 API Endpoints

### Get Plans
```
GET /api/v1/billing/plans
```
Returns available subscription plans.

### Get Subscription
```
GET /api/v1/billing/subscription
```
Returns current subscription details (requires authentication).

### Create Checkout Session
```
POST /api/v1/billing/checkout
Body: {
  "priceId": "plan_...", // Razorpay plan ID
  "successUrl": "https://app.viziqo.com/billing/success",
  "cancelUrl": "https://app.viziqo.com/billing/cancel"
}
```
Creates a Razorpay subscription and returns subscription details for checkout.

### Create Payment Order (for credits/top-up)
```
POST /api/v1/billing/order
Body: {
  "amount": 1000, // Amount in rupees
  "currency": "INR",
  "receipt": "receipt_123"
}
```
Creates a Razorpay order for one-time payment.

---

## 🚀 Production Checklist

- [ ] Complete Razorpay KYC verification
- [ ] Switch to **Live Mode** keys (`rzp_live_...`)
- [ ] Update webhook endpoint URL to production domain
- [ ] Configure webhook in Razorpay Dashboard (live mode)
- [ ] Test checkout flow end-to-end
- [ ] Test subscription cancellation
- [ ] Test plan upgrades/downgrades
- [ ] Verify invoice generation
- [ ] Test payment failure handling
- [ ] Set up monitoring/alerts for failed payments
- [ ] Configure GST settings (if applicable)

---

## 🐛 Troubleshooting

### Webhook Signature Verification Failed

- **Check webhook secret** - Ensure `RAZORPAY_WEBHOOK_SECRET` matches Razorpay dashboard
- **Check raw body** - Webhook endpoint must receive raw body (not JSON parsed)
- **Check URL** - Ensure webhook URL matches exactly in Razorpay dashboard

### Subscription Not Syncing

- **Check webhook events** - Ensure all required events are enabled
- **Check logs** - Look for webhook processing errors
- **Check notes** - Ensure `tenantId` is included in subscription notes

### Payment Failed

- **Check card** - Use valid test cards in test mode
- **Check logs** - Look for Razorpay API errors
- **Check subscription status** - Verify subscription status in Razorpay dashboard

---

## 📚 Related Documentation

- [Razorpay API Documentation](https://razorpay.com/docs/api/)
- [Razorpay Subscriptions Guide](https://razorpay.com/docs/payments/subscriptions/)
- [Razorpay Webhooks Guide](https://razorpay.com/docs/webhooks/)

---

**Need Help?** Check the Razorpay Dashboard logs and server logs for detailed error messages.
