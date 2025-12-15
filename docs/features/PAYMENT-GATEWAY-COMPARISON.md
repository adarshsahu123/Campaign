# Payment Gateway Pricing Comparison

_Last updated: December 2024_

This document compares **Cashfree**, **Razorpay**, and **Stripe** for VIZIQO's billing implementation.

---

## 📊 Complete Pricing Comparison

### Domestic Transactions (India)

| Payment Method | Cashfree | Razorpay | Stripe |
|----------------|----------|----------|--------|
| **UPI** | **0%** | 0% (under ₹2,000) | ❌ Not available |
| **Rupay Debit Cards** | **0%** | 2% + GST | ❌ Not available |
| **Credit Cards (Visa/Mastercard)** | **1.9% + GST** | 2% + GST | ❌ Not available |
| **Debit Cards (Visa/Mastercard)** | **1.9% + GST** | 2% + GST | ❌ Not available |
| **Net Banking** | **1.9% + GST** | 2% + GST | ❌ Not available |
| **Wallets (GPay, PhonePe, etc.)** | **1.9% + GST** | 2% + GST | ❌ Not available |
| **Pay Later / EMI** | 2.5% + GST | 2-3% + GST | ❌ Not available |
| **Amex / Diners Club** | 2.95% + GST | 3% + GST | ❌ Not available |

### International Transactions

| Payment Method | Cashfree | Razorpay | Stripe |
|----------------|----------|----------|--------|
| **International Cards** | 3.5% + ₹7 + GST | 3% + GST | **4.3% + 2% currency conversion** |
| **Currency Conversion** | Included | Included | +2% additional fee |

### Additional Fees

| Feature | Cashfree | Razorpay | Stripe |
|---------|----------|----------|--------|
| **Setup Fee** | ₹0 | ₹0 | ₹0 |
| **Annual Maintenance** | ₹0 | ₹0 | ₹0 |
| **Settlement Time** | **T+1** (or instant ₹1-5) | T+2 (or same-day extra fee) | T+2 |
| **Refund Charges** | ₹0 | ₹0 | ₹0 |
| **Chargeback Fee** | ₹300 | ₹300-₹500 | Varies by region |
| **GST on Fees** | 18% | 18% | 18% |

---

## 💰 Cost Analysis for VIZIQO Plans

### Scenario: ₹2,900/month subscription (Starter Plan)

**Assumptions:**
- Payment via Credit Card (most common)
- 100 transactions/month
- Average transaction: ₹2,900

#### Cashfree
- Transaction Fee: 1.9% × ₹2,900 = ₹55.10
- GST (18% on fee): ₹9.92
- **Total per transaction: ₹65.02**
- **Monthly cost (100 transactions): ₹6,502**
- **Annual cost: ₹78,024**

#### Razorpay
- Transaction Fee: 2% × ₹2,900 = ₹58.00
- GST (18% on fee): ₹10.44
- **Total per transaction: ₹68.44**
- **Monthly cost (100 transactions): ₹6,844**
- **Annual cost: ₹82,128**

#### Savings with Cashfree: ₹4,104/year (5% cheaper)

---

### Scenario: ₹9,900/month subscription (Pro Plan)

**Assumptions:**
- Payment via Credit Card
- 50 transactions/month
- Average transaction: ₹9,900

#### Cashfree
- Transaction Fee: 1.9% × ₹9,900 = ₹188.10
- GST (18% on fee): ₹33.86
- **Total per transaction: ₹221.96**
- **Monthly cost (50 transactions): ₹11,098**
- **Annual cost: ₹133,176**

#### Razorpay
- Transaction Fee: 2% × ₹9,900 = ₹198.00
- GST (18% on fee): ₹35.64
- **Total per transaction: ₹233.64**
- **Monthly cost (50 transactions): ₹11,682**
- **Annual cost: ₹140,184**

#### Savings with Cashfree: ₹7,008/year (5% cheaper)

---

### Scenario: UPI Payments (₹2,900/month)

**Assumptions:**
- Payment via UPI (most popular in India)
- 100 transactions/month

#### Cashfree
- Transaction Fee: **0%**
- **Total per transaction: ₹0**
- **Monthly cost: ₹0**
- **Annual cost: ₹0**

#### Razorpay
- Transaction Fee: 0% (under ₹2,000) or 2% (over ₹2,000)
- For ₹2,900: 2% × ₹2,900 = ₹58 + GST = ₹68.44
- **Monthly cost (100 transactions): ₹6,844**
- **Annual cost: ₹82,128**

#### Savings with Cashfree: ₹82,128/year (100% savings on UPI!)

---

## 🏆 Winner by Category

### Best for UPI Payments
**🥇 Cashfree** - 0% fees on all UPI transactions (vs Razorpay's 0% only under ₹2,000)

### Best for Card Payments
**🥇 Cashfree** - 1.9% vs Razorpay's 2% (5% cheaper)

### Best for International
**🥇 Razorpay** - 3% vs Cashfree's 3.5% + ₹7
**🥈 Stripe** - 4.3% + 2% currency conversion (only if international expansion needed)

### Best Settlement Speed
**🥇 Cashfree** - T+1 (next day) vs Razorpay's T+2

### Best for Indian Market
**🥇 Cashfree** - Lower fees, faster settlement, better UPI support

### Best for International Market
**🥇 Stripe** - Global reach, but higher fees

---

## 📈 Recommendation for VIZIQO

### Primary Choice: **Cashfree** ✅

**Reasons:**
1. **Lowest fees** - 1.9% vs 2% for cards (saves 5% on transaction fees)
2. **Zero UPI fees** - Most popular payment method in India
3. **Faster settlement** - T+1 vs T+2 (better cash flow)
4. **Indian-focused** - Optimized for Indian market
5. **Subscription support** - Full subscription API available
6. **Cost savings** - Estimated ₹4,000-₹82,000/year depending on payment mix

### Secondary Choice: **Razorpay** (Fallback)

**Reasons:**
1. Better international card support (3% vs 3.5%)
2. More established brand recognition
3. Good developer experience

### Tertiary Choice: **Stripe** (International Only)

**Reasons:**
1. Only if expanding internationally
2. Higher fees (4.3% + 2% currency conversion)
3. Not suitable for Indian market

---

## 💡 Implementation Strategy

### Recommended Approach: **Cashfree Primary + Razorpay Fallback**

1. **Primary Gateway:** Cashfree (for all Indian transactions)
   - Lower fees
   - Better UPI support
   - Faster settlement

2. **Fallback Gateway:** Razorpay (if Cashfree fails)
   - Backup option
   - Better international support

3. **International Gateway:** Stripe (future expansion)
   - Only when expanding outside India
   - Keep code ready but not active

---

## 📊 Feature Comparison

| Feature | Cashfree | Razorpay | Stripe |
|---------|----------|----------|--------|
| **Subscription API** | ✅ Yes | ✅ Yes | ✅ Yes |
| **Recurring Payments** | ✅ Yes | ✅ Yes | ✅ Yes |
| **Webhook Support** | ✅ Yes | ✅ Yes | ✅ Yes |
| **Node.js SDK** | ✅ Yes (`cashfree-pg`) | ✅ Yes (`razorpay`) | ✅ Yes (`stripe`) |
| **TypeScript Support** | ✅ Yes | ⚠️ Partial | ✅ Yes |
| **UPI AutoPay** | ✅ Yes | ✅ Yes | ❌ No |
| **Payment Links** | ✅ Yes | ✅ Yes | ✅ Yes |
| **Refunds** | ✅ Yes | ✅ Yes | ✅ Yes |
| **Invoice Generation** | ✅ Yes | ✅ Yes | ✅ Yes |
| **Multi-currency** | ⚠️ Limited | ✅ Yes | ✅ Yes |
| **PCI DSS Compliant** | ✅ Yes | ✅ Yes | ✅ Yes |
| **24/7 Support** | ✅ Yes | ✅ Yes | ✅ Yes |

---

## 🎯 Final Verdict

**For VIZIQO (Indian market focus):**

1. **🥇 Cashfree** - Best choice (lowest fees, best UPI support)
2. **🥈 Razorpay** - Good fallback option
3. **🥉 Stripe** - Only for future international expansion

**Estimated Annual Savings with Cashfree:**
- If 50% UPI, 50% Cards: **₹40,000-₹50,000/year**
- If 80% UPI, 20% Cards: **₹60,000-₹70,000/year**
- If 100% Cards: **₹4,000-₹7,000/year**

---

## 📝 Next Steps

1. ✅ Implement Cashfree as primary gateway
2. ✅ Keep Razorpay as fallback
3. ✅ Keep Stripe code for future international expansion
4. ✅ Update billing controller to support multi-gateway routing

---

**References:**
- [Cashfree Pricing](https://www.cashfree.com/payment-gateway-charges/)
- [Razorpay Pricing](https://razorpay.com/pricing/)
- [Stripe Pricing](https://stripe.com/in/pricing)
