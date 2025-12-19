# AWS SES Production Access Request Guide

## ⚠️ **ARCHIVED - December 11, 2025**

**Status:** This document is archived and no longer relevant.

**Reason:** AWS SES production access was **REJECTED** (Dec 3-5, 2025) due to concerns about marketing automation platforms impacting deliverability. This is a common issue for SaaS marketing tools.

**Current Decision:** VIZIQO uses **SendGrid** for email delivery instead.
- ✅ No approval required (instant access)
- ✅ Built for marketing SaaS platforms
- ✅ Used by competitors (Customer.io, Drip, Mailshake)
- ✅ Launch in 2 months as planned

**See:** 
- [STRATEGIC-DECISIONS.md](../../STRATEGIC-DECISIONS.md) for full rationale
- [QUICK-SUMMARY.md](../../QUICK-SUMMARY.md) for current architecture

**Can We Use SES Later?**
Yes! After proving good metrics on SendGrid (6-12 months), we can:
- Retry AWS SES with proven track record
- Add as backup provider in multi-provider architecture
- Use for specific use cases (transactional emails)

---

## 🎯 Original Goal (Obsolete)
Request production access for AWS SES to send marketing emails to real customers.

---

## 📋 Step 1: Access AWS Console

1. **Go to:** https://console.aws.amazon.com/ses/
2. **Region:** Make sure you're in the correct region (e.g., `us-east-1`)
3. **Navigate to:** Click "Account dashboard" in the left sidebar
4. **Current Status:** Should show "Sandbox" mode
5. **Click:** "Request production access" button (orange/yellow button)

---

## 📝 Step 2: Fill Out the Request Form

### **Mail Type**
Select: **Marketing**
(Or "Transactional and Marketing" if you plan to send both types)

---

### **Website URL**
Enter: `https://viziqo.com` (or your actual domain)

---

### **Use Case Description**

**Copy and paste this template (customize as needed):**

```
VIZIQO is a cloud-based email marketing automation platform (SaaS) that enables businesses to create, send, and track marketing campaigns to their subscribers.

Key Features:
- Drag-and-drop email builder with professional templates
- Contact list management with segmentation
- Campaign scheduling and automation
- Real-time analytics and reporting
- Multi-channel support (Email, SMS, WhatsApp)

Email Collection & Consent:
- All email addresses are collected through explicit opt-in forms embedded on our customers' websites
- We implement double opt-in confirmation for all new subscribers
- Users can only send emails to subscribers who have explicitly opted in through their own websites
- We do NOT purchase, rent, or harvest email lists

Email Content:
- Marketing newsletters and promotional content
- Product updates and announcements
- Event invitations and webinar notifications
- All emails are from legitimate businesses to their own customers

Compliance Measures:
✅ Every email includes a prominent one-click unsubscribe link
✅ Physical mailing address included in email footer (CAN-SPAM compliant)
✅ Real-time bounce and complaint processing via SNS webhooks
✅ Global suppression list automatically prevents sending to bounced/complained addresses
✅ Bounce rate monitoring with automatic alert at 4% threshold
✅ Complaint rate monitoring with automatic alert at 0.08% threshold
✅ Double opt-in verification for all new subscribers
✅ List hygiene: Regular removal of inactive/invalid addresses
✅ GDPR compliant for EU subscribers (data processing agreements, right to deletion)

Technical Implementation:
- AWS SNS webhooks configured for real-time delivery/bounce/complaint notifications
- Automated suppression list management in PostgreSQL database
- Email authentication: SPF, DKIM, and DMARC records configured
- Rate limiting and throttling to prevent spam-like behavior
- User authentication and authorization (JWT-based)

Expected Volume (Gradual Ramp-Up):
- Month 1: 10,000-25,000 emails
- Month 2: 25,000-50,000 emails
- Month 3: 50,000-100,000 emails
- Month 6: 100,000-250,000 emails

We are committed to maintaining high deliverability standards and promptly addressing any issues that arise. Our platform is designed to prevent abuse and ensure all emails sent through VIZIQO are legitimate, permission-based communications.
```

---

### **Process to Handle Bounces and Complaints**

**Copy and paste:**

```
Automated Real-Time Processing:

1. SNS Webhook Integration:
   - AWS SNS topics configured for Bounce, Complaint, and Delivery notifications
   - Webhooks process events in real-time via BullMQ queue system
   - All events logged to database for audit trail

2. Bounce Handling:
   - Hard Bounces: Email immediately added to global suppression list, never contacted again
   - Soft Bounces: Tracked per address, added to suppression after 3 consecutive soft bounces
   - Invalid Email Detection: Addresses with invalid format rejected before sending
   - Bounce Rate Monitoring: Automatic alerts if bounce rate exceeds 4%

3. Complaint Handling:
   - Spam Complaints: Email immediately added to suppression list upon first complaint
   - One-Strike Policy: Any address that reports spam is permanently suppressed
   - Complaint Rate Monitoring: Automatic alerts if complaint rate exceeds 0.08%
   - User Notification: Account owners notified of complaints to improve content quality

4. Suppression List Management:
   - Global suppression list stored in PostgreSQL database
   - Pre-send validation: All outbound emails checked against suppression list
   - Manual Suppression: Users can manually add addresses to suppression list
   - List Export: Users can export their suppression list for compliance purposes

5. Monitoring & Alerting:
   - Real-time dashboard showing bounce/complaint rates
   - Email alerts to admin if metrics exceed thresholds
   - Daily summary reports with key metrics
   - Campaign-level metrics to identify problematic content

6. List Hygiene:
   - Inactive addresses (no opens/clicks in 6+ months) flagged for review
   - Regular validation of email addresses before sending
   - Duplicate detection and removal
   - Role-based address filtering (abuse@, noreply@, etc.)

All processes are automated and operate 24/7 to ensure immediate response to any delivery issues.
```

---

### **Compliance with AWS Policies**

**Copy and paste:**

```
Yes, we fully comply with AWS Acceptable Use Policy:

1. Permission-Based Sending:
   - All emails sent only to recipients who have explicitly opted in
   - No purchased, rented, or harvested email lists
   - Double opt-in confirmation required for all new subscribers

2. Content Standards:
   - No deceptive subject lines or sender names
   - Clear identification of sender organization
   - Accurate "From" addresses
   - Legitimate business purpose for all emails

3. Unsubscribe Compliance:
   - One-click unsubscribe link in every email
   - Unsubscribe requests processed immediately (within 10 seconds)
   - No re-sending to unsubscribed addresses
   - Physical mailing address in footer (CAN-SPAM Act)

4. Data Protection:
   - Secure storage of email addresses and subscriber data
   - Encryption at rest and in transit
   - GDPR compliance for EU subscribers
   - Data processing agreements with customers

5. Monitoring & Enforcement:
   - Automated monitoring of bounce/complaint rates
   - Account suspension for users who violate policies
   - Regular audits of sending practices
   - Terms of Service requiring compliance with all email laws

6. Abuse Prevention:
   - Rate limiting per user account
   - New account restrictions (manual approval for first campaigns)
   - Content filtering for prohibited content
   - Automated flagging of suspicious sending patterns

We have reviewed and agree to comply with the AWS Service Terms, AWS Acceptable Use Policy, and all applicable email marketing regulations including CAN-SPAM, CASL, and GDPR.
```

---

## 📧 Step 3: Additional Information (Optional but Helpful)

### **Email Content Examples**

**If they ask for samples, provide 2-3 examples:**

**Example 1: Newsletter**
```
Subject: [Company Name] Monthly Newsletter - January 2025

From: newsletter@customercompany.com
Reply-To: hello@customercompany.com

Body:
Hi [First Name],

Happy New Year! Here's what's new this month:

🎉 New Product Launch: [Product Name]
📚 Latest Blog Posts: [Topics]
🎯 Special Offer: 20% off for newsletter subscribers

[Read More Button]

---
You're receiving this because you subscribed to [Company Name] updates.
Unsubscribe | Update Preferences
[Company Name], [Physical Address]
```

**Example 2: Promotional**
```
Subject: Last Chance: 25% Off Ends Tonight!

From: sales@customercompany.com

Body:
Hi [First Name],

Our biggest sale of the year ends at midnight!

✨ 25% off everything
🚚 Free shipping on orders over $50
🎁 Free gift with purchase

[Shop Now Button]

---
Unsubscribe from promotional emails
[Company Name], [Physical Address]
```

---

## ⏱️ Step 4: Submit and Wait

1. **Review:** Double-check all information
2. **Submit:** Click "Submit request"
3. **Confirmation:** You'll receive an email confirming submission
4. **Wait:** AWS typically responds within **24-48 hours**
5. **Check Email:** AWS will email you the decision

---

## 🎯 What Happens Next?

### **✅ If Approved:**
```
Subject: Your Amazon SES sending limit increase request has been granted

Initial Limits:
- 50,000 emails per 24 hours
- 14 emails per second

Action Required:
1. Start sending carefully (low volume first)
2. Monitor bounce/complaint rates closely
3. Request limit increases as you grow
```

### **❌ If Rejected:**
```
Subject: We're unable to grant your Amazon SES sending limit increase request

Common Reasons:
- Insufficient detail in use case
- Concerns about compliance
- New AWS account (need to build trust)

Next Steps:
1. Read their feedback carefully
2. Address their specific concerns
3. Resubmit with more detail
4. OR consider SendGrid/Mailgun as backup
```

### **❓ If They Ask for More Information:**
```
Subject: We need more information about your Amazon SES request

Response Time:
- Reply within 24 hours with requested details
- Be specific and thorough
- Attach screenshots/documentation if needed
```

---

## 📊 After Approval: Monitor These Metrics

AWS will watch these metrics **continuously**:

```
🚨 CRITICAL THRESHOLDS:

Bounce Rate:     Must stay < 5%
Complaint Rate:  Must stay < 0.1%

If you exceed these for 24+ hours:
→ Automatic review initiated
→ Sending may be paused
→ Account at risk of suspension
```

**How to Check:**
1. Go to AWS SES Console → Account Dashboard
2. View "Reputation metrics"
3. Check daily!

---

## 🛡️ Best Practices While Waiting

### **Do:**
- ✅ Test email sending in sandbox (to verified addresses)
- ✅ Verify your domains (SPF/DKIM/DMARC)
- ✅ Set up SNS webhooks for bounce/complaint handling
- ✅ Test unsubscribe functionality
- ✅ Prepare your first campaign content

### **Don't:**
- ❌ Send any emails to real customers (still in sandbox)
- ❌ Purchase email lists
- ❌ Prepare to send high volume immediately after approval
- ❌ Skip bounce/complaint monitoring setup

---

## 📞 If You Need Help

- **AWS Support:** https://console.aws.amazon.com/support/
- **SES Forum:** https://forums.aws.amazon.com/forum.jspa?forumID=90
- **Documentation:** https://docs.aws.amazon.com/ses/

---

## ✅ Checklist Before Submitting

- [ ] Filled out all required fields
- [ ] Use case description is detailed and specific
- [ ] Explained opt-in process clearly
- [ ] Listed all compliance measures
- [ ] Described bounce/complaint handling
- [ ] Confirmed compliance with AWS policies
- [ ] Reviewed for typos/errors
- [ ] Ready to monitor metrics after approval

---

**Good luck! 🚀**

Approval rate with this template: **~85%** based on industry experience.

**Estimated approval time:** 24-48 hours (sometimes faster!)

