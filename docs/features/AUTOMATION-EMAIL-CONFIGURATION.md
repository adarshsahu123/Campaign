# 📧 Automation Email Configuration Guide

This guide explains how to configure emails in your automation workflows.

---

## 📋 Table of Contents

1. [Email Provider Setup](#email-provider-setup)
2. [Configuring Email in Automation Flow](#configuring-email-in-automation-flow)
3. [Email Content Variables](#email-content-variables)
4. [Example Email Templates](#example-email-templates)
5. [Troubleshooting](#troubleshooting)

---

## 🔧 Email Provider Setup

Before emails can be sent, you need to configure an email provider. The system supports two providers:

### Option 1: Amazon SES (Default)

**Step 1:** Add these environment variables to your `.env` file:

```env
EMAIL_PROVIDER="ses"
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="your-access-key-id"
AWS_SECRET_ACCESS_KEY="your-secret-access-key"
AWS_SES_FROM_EMAIL="noreply@yourdomain.com"
AWS_SES_FROM_NAME="Your Company Name"
```

**Step 2:** Get AWS credentials:
1. Go to [AWS Console](https://console.aws.amazon.com/)
2. Navigate to **IAM** → **Users** → Create user with SES permissions
3. Create access keys
4. Copy the keys to your `.env` file

**Step 3:** Verify your email domain in SES:
1. Go to **SES** → **Verified identities**
2. Add and verify your domain or email address

---

### Option 2: SendGrid

**Step 1:** Add these environment variables to your `.env` file:

```env
EMAIL_PROVIDER="sendgrid"
SENDGRID_API_KEY="SG.your-api-key-here"
SENDGRID_FROM_EMAIL="noreply@yourdomain.com"
SENDGRID_FROM_NAME="Your Company Name"
```

**Step 2:** Get SendGrid API key:
1. Sign up at [SendGrid](https://signup.sendgrid.com/)
2. Go to **Settings** → **API Keys**
3. Click **Create API Key**
4. Choose **Full Access** or **Mail Send** permission
5. Copy the key (starts with `SG.`) to your `.env` file

**Step 3:** Verify your sender email in SendGrid:
1. Go to **Settings** → **Sender Authentication**
2. Verify your email address or domain

---

## 🎨 Configuring Email in Automation Flow

### Step 1: Create or Edit an Automation

1. Go to **Automations** page
2. Click **Create Automation** or edit an existing one
3. Click **Edit** on the automation card

### Step 2: Add a Send Email Action

1. In the flow builder, click the **+** button
2. Select **Action** node
3. Click on the action node to open the configuration panel

### Step 3: Configure Email Settings

In the configuration panel on the right:

1. **Select Action Type:**
   - Choose **Send Email** from the dropdown

2. **Enter Email Subject:**
   - Type your email subject line
   - Example: `Welcome to our platform!`

3. **Enter Email Content (HTML):**
   - Type your email content in HTML format
   - You can use variables like `{{firstName}}`, `{{lastName}}`, `{{email}}`
   - Example:
   ```html
   <h1>Welcome {{firstName}}!</h1>
   <p>Thank you for joining us. We're excited to have you on board.</p>
   <p>Best regards,<br>The Team</p>
   ```

4. **Save the Configuration:**
   - Click outside the panel or close it
   - The configuration is automatically saved

### Step 4: Connect the Flow

1. Connect the trigger (e.g., "Contact Created") to your email action
2. Add any delays or branches as needed
3. Click **Save** to save your automation
4. Click **Publish** to activate it

---

## 📝 Email Content Variables

You can use these variables in your email content, and they will be automatically replaced with the contact's information:

| Variable | Description | Example Output |
|----------|-------------|----------------|
| `{{firstName}}` | Contact's first name | "John" |
| `{{lastName}}` | Contact's last name | "Doe" |
| `{{email}}` | Contact's email address | "john@example.com" |

### Example with Variables:

```html
<h1>Hello {{firstName}} {{lastName}}!</h1>
<p>Your email address is: {{email}}</p>
<p>We're glad to have you on board!</p>
```

**Output for contact "John Doe" (john@example.com):**
```html
<h1>Hello John Doe!</h1>
<p>Your email address is: john@example.com</p>
<p>We're glad to have you on board!</p>
```

---

## 📧 Example Email Templates

### Welcome Email Template

```html
<h1 style="color: #333; font-size: 24px;">Welcome {{firstName}}!</h1>
<p style="color: #666; font-size: 16px;">Thank you for joining our platform. We're excited to have you on board!</p>
<p style="color: #666; font-size: 16px;">If you have any questions, feel free to reach out to us.</p>
<p style="color: #666; font-size: 16px;">Best regards,<br>The Team</p>
```

### Onboarding Email Template

```html
<div style="max-width: 600px; margin: 0 auto; padding: 20px;">
  <h1 style="color: #4F46E5; font-size: 28px;">Welcome {{firstName}}!</h1>
  <p style="color: #374151; font-size: 16px; line-height: 1.6;">
    We're thrilled to have you join our community. Here's what you can do next:
  </p>
  <ul style="color: #374151; font-size: 16px; line-height: 1.8;">
    <li>Complete your profile</li>
    <li>Explore our features</li>
    <li>Connect with other members</li>
  </ul>
  <p style="color: #374151; font-size: 16px; line-height: 1.6;">
    If you need help, just reply to this email!
  </p>
  <p style="color: #6B7280; font-size: 14px; margin-top: 30px;">
    Best regards,<br>
    The Team
  </p>
</div>
```

### Simple Text Email

```html
<p>Hi {{firstName}},</p>
<p>Thank you for signing up! We're excited to have you on board.</p>
<p>Best regards,<br>The Team</p>
```

---

## 🔍 Troubleshooting

### Emails Not Sending

**Check 1: Email Provider Configuration**
- Verify your `.env` file has the correct provider settings
- Check that API keys/credentials are correct
- Restart your API server after changing `.env`

**Check 2: Email Content**
- Make sure you've entered both subject and content
- Verify HTML is valid (use a simple template first)
- Check that variables are spelled correctly (case-sensitive)

**Check 3: Automation Status**
- Ensure automation is **Active** (not Draft or Paused)
- Verify the trigger is working (test by creating a contact)

**Check 4: Contact Email**
- Make sure the contact has a valid email address
- Check the contact record in the database

### Email Provider Errors

**SES Errors:**
- Verify your AWS credentials are correct
- Check that your email/domain is verified in SES
- Ensure you're not in SES sandbox mode (if sending to unverified emails)

**SendGrid Errors:**
- Verify your API key is correct
- Check that your sender email is verified
- Review SendGrid dashboard for error details

### Testing Emails

1. **Create a test contact:**
   - Go to Contacts page
   - Create a new contact with your email address

2. **Trigger the automation:**
   - If trigger is "Contact Created", the email should send automatically
   - Or manually trigger via the automation's "Test" button

3. **Check email logs:**
   - Check your email inbox (and spam folder)
   - Review API logs for any errors
   - Check the Messages table in database for status

---

## 📚 Additional Resources

- [Automation Testing Guide](./AUTOMATION-TESTING-GUIDE.md)
- [Email Provider Setup](../setup/MESSAGING-PROVIDERS-SETUP.md)
- [SendGrid Setup Guide](../setup/SENDGRID_INBOUND_PARSE_SETUP.md)

---

## 💡 Tips

1. **Start Simple:** Begin with a simple text email to test, then add HTML styling
2. **Test Variables:** Always test with a real contact to see variable replacement
3. **Mobile-Friendly:** Use responsive HTML and test on mobile devices
4. **Unsubscribe:** The system automatically adds unsubscribe links to emails
5. **Preview:** Test your automation with a test contact before publishing

---

**Last Updated:** 2024
**Version:** 1.0
