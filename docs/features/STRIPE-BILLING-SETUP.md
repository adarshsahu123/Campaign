# Stripe Billing Setup Guide

_Last updated: December 2024_

This guide covers setting up Stripe billing for VIZIQO, including configuration, webhook setup, and testing.

---

## 📋 Prerequisites

1. **Stripe Account** - Sign up at [stripe.com](https://stripe.com)
2. **API Keys** - Get your Stripe API keys from the dashboard
3. **Webhook Secret** - Configure webhook endpoint in Stripe dashboard

---

## 🔧 Environment Variables

Add these to your `.env` file:

```bash
# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_... # Your Stripe secret key
STRIPE_WEBHOOK_SECRET=whsec_... # Webhook signing secret (get from Stripe dashboard)
```

### Getting Your Stripe Keys

1. **Secret Key:**
   - Go to [Stripe Dashboard](https://dashboard.stripe.com)
   - Navigate to **Developers** → **API keys**
   - Copy your **Secret key** (starts with `sk_test_` for test mode, `sk_live_` for production)

2. **Webhook Secret:**
   - Go to **Developers** → **Webhooks**
   - Click **Add endpoint**
   - URL: `https://your-domain.com/api/v1/billing/webhook`
   - Select events:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.paid`
     - `invoice.payment_failed`
   - Copy the **Signing secret** (starts with `whsec_`)

---

## 🛠️ Stripe Products Setup

### Step 1: Create Products in Stripe Dashboard

1. Go to **Products** in Stripe Dashboard
2. Create products for each plan:

#### Starter Plan
- **Name:** Starter
- **Price:** $29/month
- **Billing period:** Monthly
- **Copy the Price ID** (starts with `price_`)

#### Pro Plan
- **Name:** Pro
- **Price:** $99/month
- **Billing period:** Monthly
- **Copy the Price ID**

#### Agency Plan
- **Name:** Agency
- **Price:** $299/month
- **Billing period:** Monthly
- **Copy the Price ID**

### Step 2: Update Price IDs in Code

Edit `apps/api/src/modules/billing/subscription-plans.config.ts`:

```typescript
export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  // ... other plans
  {
    id: PlanTier.STARTER,
    // ...
    stripePriceId: 'price_YOUR_STARTER_PRICE_ID', // Add your Stripe price ID
  },
  {
    id: PlanTier.PRO,
    // ...
    stripePriceId: 'price_YOUR_PRO_PRICE_ID', // Add your Stripe price ID
  },
  // ...
];
```

### Step 3: Update Price ID Mapping

Edit `apps/api/src/modules/billing/stripe.service.ts`:

```typescript
private getPlanFromPriceId(priceId: string): PlanTier {
  const priceIdToPlan: Record<string, PlanTier> = {
    'price_YOUR_STARTER_PRICE_ID': PlanTier.STARTER,
    'price_YOUR_PRO_PRICE_ID': PlanTier.PRO,
    'price_YOUR_AGENCY_PRICE_ID': PlanTier.AGENCY,
  };
  return priceIdToPlan[priceId] || PlanTier.TRIAL;
}
```

---

## 🧪 Testing

### Test Mode

1. Use **Test Mode** keys (start with `sk_test_`)
2. Use Stripe test cards:
   - **Success:** `4242 4242 4242 4242`
   - **Decline:** `4000 0000 0000 0002`
   - **3D Secure:** `4000 0025 0000 3155`
   - Any future expiry date, any CVC

### Testing Webhooks Locally

Use Stripe CLI:

```bash
# Install Stripe CLI
# https://stripe.com/docs/stripe-cli

# Login
stripe login

# Forward webhooks to local server
stripe listen --forward-to localhost:4000/api/v1/billing/webhook

# Trigger test events
stripe trigger checkout.session.completed
stripe trigger customer.subscription.created
```

---

## 📡 Webhook Endpoint

The webhook endpoint is available at:
```
POST /api/v1/billing/webhook
```

**Important:** This endpoint requires raw body for signature verification. The server is configured to handle this automatically.

---

## 🔐 Security

1. **Always verify webhook signatures** - The service automatically verifies signatures
2. **Use HTTPS in production** - Stripe requires HTTPS for webhooks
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
  "priceId": "price_...",
  "successUrl": "https://app.viziqo.com/billing/success",
  "cancelUrl": "https://app.viziqo.com/billing/cancel"
}
```
Creates a Stripe checkout session and returns the checkout URL.

### Create Billing Portal Session
```
POST /api/v1/billing/portal
Body: {
  "returnUrl": "https://app.viziqo.com/settings/billing"
}
```
Creates a Stripe billing portal session for managing subscription.

---

## 🚀 Production Checklist

- [ ] Switch to **Live Mode** keys (`sk_live_...`)
- [ ] Update webhook endpoint URL to production domain
- [ ] Configure webhook in Stripe Dashboard (live mode)
- [ ] Test checkout flow end-to-end
- [ ] Test subscription cancellation
- [ ] Test plan upgrades/downgrades
- [ ] Verify invoice generation
- [ ] Test payment failure handling
- [ ] Set up monitoring/alerts for failed payments

---

## 🐛 Troubleshooting

### Webhook Signature Verification Failed

- **Check webhook secret** - Ensure `STRIPE_WEBHOOK_SECRET` matches Stripe dashboard
- **Check raw body** - Webhook endpoint must receive raw body (not JSON parsed)
- **Check URL** - Ensure webhook URL matches exactly in Stripe dashboard

### Subscription Not Syncing

- **Check webhook events** - Ensure all required events are enabled
- **Check logs** - Look for webhook processing errors
- **Check metadata** - Ensure `tenantId` is included in subscription metadata

### Payment Failed

- **Check card** - Use valid test cards in test mode
- **Check logs** - Look for Stripe API errors
- **Check subscription status** - Verify subscription status in Stripe dashboard

---

## 📚 Related Documentation

- [Stripe API Documentation](https://stripe.com/docs/api)
- [Stripe Webhooks Guide](https://stripe.com/docs/webhooks)
- [Stripe Testing Guide](https://stripe.com/docs/testing)

---

**Need Help?** Check the Stripe Dashboard logs and server logs for detailed error messages.
