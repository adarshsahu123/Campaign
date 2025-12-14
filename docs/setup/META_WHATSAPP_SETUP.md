# Meta WhatsApp Business API Setup Guide

This guide explains how to configure and use Meta's WhatsApp Business API with the Campaign platform.

## Overview

The platform uses **Meta WhatsApp Business API** as the primary WhatsApp provider. This provides direct integration with Meta's Cloud API for sending template messages, session messages (replies), and receiving webhooks.

## Environment Variables

Add the following environment variables to your `.env` file:

```bash
# WhatsApp Provider (Meta is the only supported provider)
WHATSAPP_PROVIDER=meta

# Meta WhatsApp Business API Configuration
META_WHATSAPP_ACCESS_TOKEN=your_access_token_here
META_WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id_here
META_WHATSAPP_BUSINESS_ACCOUNT_ID=your_business_account_id_here
META_WHATSAPP_VERIFY_TOKEN=your_webhook_verify_token_here
META_API_VERSION=v21.0  # Optional, defaults to v21.0
```

## Getting Your Meta Credentials

### 1. Access Token
- Go to [Meta for Developers](https://developers.facebook.com/)
- Create or select your app
- Navigate to **WhatsApp > API Setup**
- Copy the **Temporary Access Token** (for testing) or generate a **Permanent Access Token** (for production)

### 2. Phone Number ID
- In the same **WhatsApp > API Setup** page
- Find your **Phone number ID** (it's a numeric ID, not the phone number itself)

### 3. Business Account ID
- In **WhatsApp > API Setup**
- Find your **WhatsApp Business Account ID**

### 4. Webhook Verify Token
- Create a secure random string (e.g., using `openssl rand -hex 32`)
- This will be used to verify webhook requests from Meta

## Webhook Configuration

### Webhook URL
Set your webhook URL in Meta's dashboard:
```
https://your-domain.com/api/v1/webhooks/meta/whatsapp
```

### Webhook Verification
Meta will send a GET request to verify your webhook:
```
GET /api/v1/webhooks/meta/whatsapp?hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=CHALLENGE_STRING
```

The endpoint will return the `hub.challenge` value if verification succeeds.

### Webhook Events
Subscribe to the following webhook events in Meta's dashboard:
- ✅ **messages** - Incoming messages AND delivery status updates (sent, delivered, read, failed)
  - **Note:** Status updates come automatically with the `messages` subscription. There's no separate `message_status` field.
  - Status updates appear in the `statuses` array within the webhook payload
- (Optional) **tracking_events** - Additional tracking events (if you need more detailed tracking)

**Important:** You only need to subscribe to `messages` to receive both incoming messages and delivery status updates. The status updates will be in the `statuses` array of the webhook payload.

### ⚠️ Status Updates Not Received?

If you're not receiving status update webhooks for campaign messages, check:

1. **App Status**: Meta may not send status updates if your app is in **Development Mode**
   - Go to Meta Developer Dashboard → Your App → App Review
   - Check if your app is published or still in development
   - **Development Mode**: Only receives webhooks for test messages
   - **Published App**: Receives all webhooks including status updates

2. **Business Verification**: Complete Business Verification to publish your app
   - Go to Meta Business Settings → Business Info
   - Complete the verification process

3. **Test vs Production**: 
   - Test messages (from Meta dashboard) will trigger webhooks
   - Campaign messages may not trigger webhooks until app is published

4. **Webhook Logs**: Check your logs for webhook payloads
   - Look for `📋 Webhook payload structure` in logs
   - If `statusesCount: 0` or no webhooks received, Meta isn't sending them
   - This is usually due to app being in Development Mode

## API Endpoints

### Send Template Message
```typescript
POST /api/v1/messages/whatsapp
{
  "to": "919876543210",
  "templateName": "hello_world",
  "variables": {
    "1": "John"
  }
}
```

### Send Session Message (Reply)
```typescript
POST /api/v1/conversations/:id/reply
{
  "content": "Hello, how can I help you?"
}
```

## Key Features

### Template Messages
- Templates must be approved by Meta before use
- Support for text, media (image/video/document), and button templates
- Variable substitution in template body and header

### Session Messages (Replies)
- 24-hour messaging window for replies after user initiates conversation
- Support for text and media messages
- Automatic fallback to template messages if window expires

### Phone Number Format
- International format without '+' (e.g., 919876543210)
- 10-15 digits required

## Testing

1. Ensure all Meta credentials are configured in `.env`
2. Test sending a template message via API
3. Test webhook reception by sending a message to your test number
4. Verify incoming messages are processed correctly

## Troubleshooting

### "Invalid OAuth access token"
- Check that `META_WHATSAPP_ACCESS_TOKEN` is correct
- Ensure token hasn't expired (temporary tokens expire in 24 hours)
- Generate a new permanent token for production

### "Phone number ID not found"
- Verify `META_WHATSAPP_PHONE_NUMBER_ID` matches your Meta dashboard
- Ensure the phone number is verified in Meta Business Manager

### Webhook not receiving events
- Verify webhook URL is accessible from internet
- Check webhook verification token matches
- Ensure correct events are subscribed in Meta dashboard
- Check server logs for webhook errors

### "Cannot send session message. 24-hour messaging window has expired"
- This is expected behavior - use template messages outside the 24-hour window
- Session messages only work when user has messaged you within last 24 hours

## Support

For Meta-specific issues, refer to:
- [Meta WhatsApp Business API Documentation](https://developers.facebook.com/docs/whatsapp)
- [Meta Graph API Reference](https://developers.facebook.com/docs/graph-api)

