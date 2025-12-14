# 🚀 Quick Start: Test Email in 5 Minutes

## Prerequisites
- AWS Account
- Email to verify (Gmail, Outlook, etc.)
- App running locally

---

## Step 1: AWS SES Setup (3 minutes)

### Verify Email Address
```
1. Go to: https://console.aws.amazon.com/ses
2. Click "Verified identities" → "Create identity"
3. Choose "Email address"
4. Enter YOUR email (e.g., yourname@gmail.com)
5. Check inbox → Click verification link ✅
```

### Get AWS Credentials
```
1. Go to: https://console.aws.amazon.com/iam
2. Create user: "viziqo-ses"
3. Attach policy: "AmazonSESFullAccess"
4. Create access key → Save:
   - AWS_ACCESS_KEY_ID
   - AWS_SECRET_ACCESS_KEY
```

---

## Step 2: Configure App (1 minute)

### Edit `apps/api/.env`
```env
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA****************
AWS_SECRET_ACCESS_KEY=****************************************
AWS_SES_FROM_EMAIL=yourname@gmail.com
```

### Restart App
```bash
# Ctrl+C to stop, then:
pnpm dev
```

---

## Step 3: Send Test Email (1 minute)

### Get Auth Token
```bash
# Login (or use existing token)
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password123"}'
```

### Get Workspace ID
```bash
curl http://localhost:4000/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Create & Send Email
```bash
# Replace YOUR_TOKEN and YOUR_WORKSPACE_ID
curl -X POST http://localhost:4000/api/v1/campaigns \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Quick Test",
    "channel": "EMAIL",
    "subject": "Test Email",
    "content": {
      "html": "<h1>Hello!</h1><p>This is a test.</p>"
    },
    "workspaceId": "YOUR_WORKSPACE_ID",
    "contactIds": [],
    "send": true
  }'
```

---

## Step 4: Check Your Inbox! 📧

**Email should arrive in 1-2 minutes.**

> **Note:** In sandbox mode, you can only send to verified emails.
> Send to yourself for testing.

---

## ✅ Success!

If email arrived, your system is working! 🎉

**For full testing with webhooks, see:** `EMAIL-TESTING-GUIDE.md`

---

## 🐛 Troubleshooting

### Email Not Received?

**1. Check verified emails:**
```
AWS Console → SES → Verified identities
Both sender and recipient must be verified in sandbox mode
```

**2. Check spam folder**

**3. Check logs:**
```bash
# Look for errors
grep ERROR in terminal output
```

**4. Test with SES simulator:**
```bash
# In campaign, use:
"contactIds": [{"email": "success@simulator.amazonses.com"}]
```

---

## 🚀 Next Steps

1. **Set up webhooks** - Track delivery, opens, clicks
   - See: `EMAIL-TESTING-GUIDE.md` → Part 1, Step 4-7

2. **Request production access** - Send to any email
   - SES Console → Request production access

3. **Build email templates** - Use the drag-drop builder
   - http://localhost:3000/campaigns/new

---

**Need help? See full guide:** `EMAIL-TESTING-GUIDE.md` 📚

