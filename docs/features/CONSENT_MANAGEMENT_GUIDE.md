# Consent Management Guide - Multi-Tenant Application

## 📋 **Overview**

Your application supports multiple workspaces (customers), and each workspace needs to manage consent for their contacts. This guide explains how consent works for **Email (SendGrid)** and **WhatsApp (Meta)**.

---

## 🏗️ **Current Architecture**

### **Consent Storage (Per Contact)**

Each contact has consent flags:
```typescript
{
  consentEmail: boolean,  // Email consent
  consentSMS: boolean,   // SMS consent  
  consentWA: boolean,    // WhatsApp consent
  unsubscribed: boolean, // Global unsubscribe
  unsubscribedAt: Date,  // When they unsubscribed
}
```

### **Consent is Workspace-Specific**

- Each contact belongs to a `workspaceId`
- Consent is stored per contact, per workspace
- Workspace A's consent ≠ Workspace B's consent (even for same email/phone)

---

## 📧 **Email Consent (SendGrid)**

### **How Users Give Consent**

#### **Option 1: Explicit Opt-In (Recommended)**

1. **Sign-up Form:**
   ```html
   <form>
     <input type="email" name="email" />
     <label>
       <input type="checkbox" name="consentEmail" />
       I agree to receive marketing emails
     </label>
     <button>Subscribe</button>
   </form>
   ```

2. **Double Opt-In (Best Practice):**
   - User signs up → System sends confirmation email
   - User clicks link → `consentEmail = true`
   - Until confirmed, `consentEmail = false`

3. **API Call:**
   ```typescript
   POST /api/v1/contacts
   {
     "email": "user@example.com",
     "workspaceId": "workspace-123",
     "consentEmail": true  // Explicit consent
   }
   ```

#### **Option 2: Implicit Consent (When User Replies)**

When a user replies to an email:
- System automatically sets `consentEmail = true`
- This is **implicit consent** (they're engaging with you)

**Current Implementation:**
```typescript
// In sendgrid-webhook.service.ts
contact = await this.db.contact.create({
  data: {
    workspaceId,
    email: from,
    consentEmail: true, // User is replying, so they consent
    status: 'ACTIVE',
  },
});
```

### **How Consent is Checked**

Before sending campaigns:
```typescript
// In campaigns.service.ts
if (campaign.channel === Channel.EMAIL) {
  baseContactFilter.consentEmail = true; // Only send to consented contacts
}
```

### **Unsubscribe Flow**

1. **Unsubscribe Link in Email:**
   ```
   https://your-domain.com/unsubscribe?token=xyz
   ```

2. **User Clicks Link:**
   - Sets `consentEmail = false`
   - Sets `unsubscribed = true`
   - Sets `unsubscribedAt = timestamp`

3. **Future Campaigns:**
   - Automatically excludes unsubscribed contacts
   - No emails sent to them

---

## 📱 **WhatsApp Consent (Meta)**

### **Meta's Requirements**

Meta requires **explicit opt-in** for WhatsApp Business messages:

1. **User must explicitly agree** to receive WhatsApp messages
2. **Cannot send unsolicited messages** (spam)
3. **Must provide opt-out** mechanism
4. **24-hour window** for free-form messages (after user messages you)

### **How Users Give Consent**

#### **Option 1: Web Form (Recommended)**

```html
<form>
  <input type="tel" name="phone" />
  <label>
    <input type="checkbox" name="consentWA" required />
    I agree to receive WhatsApp messages from [Company Name]
  </label>
  <button>Subscribe via WhatsApp</button>
</form>
```

**API Call:**
```typescript
POST /api/v1/contacts
{
  "phone": "+1234567890",
  "workspaceId": "workspace-123",
  "consentWA": true  // Explicit consent
}
```

#### **Option 2: SMS/Email Opt-In**

Send SMS or Email asking:
```
"Reply YES to receive WhatsApp updates from [Company]"
```

#### **Option 3: In-Person/Phone**

- Customer service rep asks: "Can we send you WhatsApp updates?"
- User says "Yes" → Rep sets `consentWA = true` in system

#### **Option 4: Implicit Consent (When User Messages First)**

When a user sends you a WhatsApp message:
- System automatically sets `consentWA = true`
- You can reply within 24 hours (free-form)
- After 24 hours, must use approved templates

**Current Implementation:**
```typescript
// In meta-webhook.service.ts
contact = await this.db.contact.create({
  data: {
    workspaceId,
    phone: senderPhone,
    consentWA: true, // User is messaging us, so they consent
    status: 'ACTIVE',
  },
});
```

### **How Consent is Checked**

Before sending campaigns:
```typescript
// In campaigns.service.ts
if (campaign.channel === Channel.WHATSAPP) {
  baseContactFilter.consentWA = true; // Only send to consented contacts
}
```

### **Unsubscribe Flow**

1. **User sends "STOP" or "UNSUBSCRIBE":**
   - System detects keyword
   - Sets `consentWA = false`
   - Sets `unsubscribed = true`

2. **Or via Preference Center:**
   ```
   https://your-domain.com/preferences?token=xyz
   ```

---

## 🏢 **Multi-Tenant Consent Management**

### **Per Workspace Consent**

Each workspace manages their own contacts and consent:

```
Workspace A (Customer 1)
├── Contact: john@example.com
│   ├── consentEmail: true (given to Workspace A)
│   └── consentWA: false
│
Workspace B (Customer 2)
├── Contact: john@example.com (same email, different workspace)
│   ├── consentEmail: false (NOT given to Workspace B)
│   └── consentWA: true (given to Workspace B)
```

**Key Point:** Same email/phone can have different consent per workspace!

### **Workspace Admin Can:**

1. **View Consent Status:**
   - See which contacts have consent
   - Filter by consent status

2. **Manually Set Consent:**
   ```typescript
   PUT /api/v1/contacts/:id
   {
     "consentEmail": true,
     "consentWA": true
   }
   ```

3. **Bulk Import with Consent:**
   ```typescript
   POST /api/v1/contacts/bulk-import
   {
     "contacts": [
       {
         "email": "user@example.com",
         "consentEmail": true,
         "consentWA": false
       }
     ]
   }
   ```

---

## 🔄 **Consent Flow Examples**

### **Scenario 1: New Contact Sign-Up**

1. User fills form on Workspace A's website
2. Form includes: "Subscribe to emails" checkbox
3. User checks box → `consentEmail = true`
4. Workspace A can now send emails to this contact

### **Scenario 2: User Replies to Email**

1. Workspace A sends campaign email
2. User replies → Goes to `replies@viziqo.com`
3. System automatically:
   - Finds/creates contact
   - Sets `consentEmail = true` (implicit consent)
   - Creates conversation
4. Workspace A can continue emailing

### **Scenario 3: WhatsApp Opt-In**

1. User visits Workspace B's website
2. Clicks "Subscribe via WhatsApp"
3. Enters phone number
4. System sets `consentWA = true` for Workspace B
5. Workspace B can send WhatsApp campaigns

### **Scenario 4: User Unsubscribes**

1. User clicks unsubscribe link in email
2. System sets:
   - `consentEmail = false`
   - `unsubscribed = true`
3. Future campaigns automatically exclude this contact

---

## ✅ **Best Practices**

### **1. Explicit Consent (Recommended)**

- Always ask users to explicitly opt-in
- Use checkboxes (not pre-checked)
- Clear language: "I agree to receive marketing emails"

### **2. Double Opt-In for Email**

- Send confirmation email after sign-up
- User must click link to confirm
- Only set `consentEmail = true` after confirmation

### **3. Consent Records**

- Store when consent was given (`consentEmailAt`, `consentWAAt`)
- Store how consent was obtained (form, reply, manual)
- Keep audit trail for compliance

### **4. Easy Unsubscribe**

- Provide unsubscribe link in every email
- Honor unsubscribe requests immediately
- Don't send to unsubscribed contacts

### **5. Per-Workspace Management**

- Each workspace manages their own consent
- Workspace admins can view/edit consent
- Consent is workspace-specific

---

## 🚨 **Compliance Notes**

### **GDPR (EU)**

- Requires explicit consent
- Must be easy to withdraw
- Must document consent

### **CAN-SPAM (US)**

- Must honor unsubscribe requests
- Must include unsubscribe link
- Must process within 10 business days

### **Meta WhatsApp Policy**

- Explicit opt-in required
- Must provide opt-out
- Cannot send unsolicited messages
- 24-hour window for free-form messages

---

## 📝 **What's Currently Implemented**

✅ **Consent Storage:** `consentEmail`, `consentWA` flags  
✅ **Consent Checking:** Before sending campaigns  
✅ **Implicit Consent:** When users reply/message  
✅ **Unsubscribe:** Via links and preferences  
✅ **Workspace Isolation:** Consent per workspace  

## 🔨 **What's Missing (Future Enhancements)**

❌ **Double Opt-In:** Confirmation email flow  
❌ **Consent History:** When/how consent was given  
❌ **Consent UI:** Admin interface to manage consent  
❌ **Consent Forms:** Pre-built sign-up forms  
❌ **Consent Analytics:** Track consent rates per workspace  

---

## 🎯 **Recommendations**

1. **For Email:**
   - Implement double opt-in
   - Add consent timestamp fields
   - Create consent management UI

2. **For WhatsApp:**
   - Require explicit opt-in (Meta requirement)
   - Add consent collection forms
   - Track consent source

3. **For Multi-Tenant:**
   - Each workspace manages their own consent
   - Provide consent management dashboard
   - Show consent statistics per workspace

---

**Need Help?** Check the code in:
- `apps/api/src/modules/contacts/contacts.service.ts` - Contact creation/updates
- `apps/api/src/modules/campaigns/campaigns.service.ts` - Consent filtering
- `apps/api/src/modules/messaging/webhooks/` - Implicit consent on replies

