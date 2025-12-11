# Messaging Providers Setup Guide

## Overview

The messaging providers system has been implemented to enable sending emails, SMS, and WhatsApp messages through VIZIQO campaigns.

## What Was Implemented

### 1. Provider Interfaces
- `IEmailProvider` - Interface for email providers
- `ISMSProvider` - Interface for SMS providers  
- `IWhatsAppProvider` - Interface for WhatsApp providers

### 2. Provider Implementations

#### AWS SES (Email)
- **File**: `apps/api/src/modules/messaging/providers/email/ses.provider.ts`
- **Features**:
  - Send individual emails
  - Send bulk emails
  - Email validation
  - HTML and text content support
  - Configuration set support for tracking

#### MSG91 (SMS)
- **File**: `apps/api/src/modules/messaging/providers/sms/msg91.provider.ts`
- **Features**:
  - Send SMS with DLT template support
  - DLT header enforcement
  - Variable replacement in messages
  - Phone number validation and formatting
  - Bulk sending support

#### Gupshup (WhatsApp)
- **File**: `apps/api/src/modules/messaging/providers/whatsapp/gupshup.provider.ts`
- **Features**:
  - Send WhatsApp template messages
  - Variable support
  - Media attachment support
  - Phone number validation

### 3. Message Queue System (BullMQ)

- **Queues**: `email`, `sms`, `whatsapp`
- **Features**:
  - Automatic retries (3 attempts with exponential backoff)
  - Job cleanup (completed: 24h, failed: 7 days)
  - Concurrent processing (Email: 10, SMS: 20, WhatsApp: 15)

### 4. Worker Processors

- **EmailProcessor**: Processes email jobs from queue
- **SMSProcessor**: Processes SMS jobs from queue
- **WhatsAppProcessor**: Processes WhatsApp jobs from queue

Each processor:
- Updates message status in database
- Calls appropriate provider
- Handles success/failure
- Logs events

### 5. Message Orchestrator

- **File**: `apps/api/src/modules/messaging/services/message-orchestrator.service.ts`
- **Features**:
  - Routes messages to appropriate queue based on channel
  - Creates message records in database
  - Validates consent before queuing
  - Handles campaign message queuing

### 6. Webhook Handlers

#### SES Webhooks
- **Endpoint**: `POST /api/webhooks/ses`
- **Handles**:
  - Delivery notifications
  - Bounce handling (hard/soft)
  - Complaint handling (unsubscribe)
  - Open tracking
  - Click tracking

#### MSG91 Webhooks
- **Endpoint**: `POST /api/webhooks/msg91`
- **Handles**:
  - Delivery reports
  - Failure reports

#### Gupshup Webhooks
- **Endpoint**: `POST /api/webhooks/gupshup`
- **Handles**:
  - Delivery status
  - Read receipts
  - Reply handling (for inbox feature)

## Environment Variables Required

Add these to your `apps/api/.env` file:

### Redis (Required for Queue)
```env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
```

### AWS SES (Email)
```env
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_SES_FROM_EMAIL=noreply@yourdomain.com
AWS_SES_FROM_NAME=Your Company Name
AWS_SES_CONFIG_SET=your-config-set-name  # Optional
```

### MSG91 (SMS)
```env
MSG91_AUTH_KEY=your-auth-key
MSG91_SENDER_ID=your-sender-id
MSG91_ROUTE=4  # 4 = Transactional, 1 = Promotional
MSG91_DEFAULT_TEMPLATE_ID=your-template-id  # Optional
```

### Gupshup (WhatsApp)
```env
GUPSHUP_API_KEY=your-api-key
GUPSHUP_APP_NAME=your-app-name
GUPSHUP_BASE_URL=https://api.gupshup.io/sm/api/v1  # Optional, defaults to this
```

## Usage

### Sending a Campaign

1. Create a campaign via `POST /api/v1/campaigns`
2. Send the campaign via `POST /api/v1/campaigns/:id/send?workspaceId=xxx`

The orchestrator will:
- Get all contacts from the campaign's segment
- Validate consent for each contact
- Create message records
- Queue messages to appropriate queue
- Workers process and send via providers

### Message Status Flow

1. **QUEUED** - Message is in queue
2. **SENDING** - Worker is processing
3. **SENT** - Successfully sent to provider
4. **DELIVERED** - Provider confirmed delivery (via webhook)
5. **FAILED** - Send failed or bounced
6. **BOUNCED** - Email bounced (hard bounce)

## Webhook Setup

### AWS SES
1. Go to AWS SES Console
2. Create SNS Topic
3. Subscribe to: Delivery, Bounce, Complaint, Open, Click
4. Set webhook URL: `https://yourdomain.com/api/webhooks/ses`
5. Confirm subscription

### MSG91
1. Go to MSG91 Dashboard
2. Navigate to Webhooks section
3. Set webhook URL: `https://yourdomain.com/api/webhooks/msg91`
4. Enable DLR (Delivery Report) webhooks

### Gupshup
1. Go to Gupshup Dashboard
2. Navigate to Webhooks section
3. Set webhook URL: `https://yourdomain.com/api/webhooks/gupshup`
4. Enable delivery and read receipts

## Testing

### Local Testing (Without Real Providers)

You can test the queue system locally with Redis:

```bash
# Start Redis (if using Docker)
docker run -d -p 6379:6379 redis:alpine

# Start the API
pnpm dev
```

The workers will start automatically and process jobs from the queues.

### Testing with Real Providers

1. Set up provider accounts and get API keys
2. Add environment variables
3. Create a test campaign
4. Send the campaign
5. Check logs for processing status
6. Verify webhooks are received

## Next Steps

### Remaining Tasks (30%)
- [ ] Rate limiting and warmup for SES
- [ ] Domain verification flow for SES
- [ ] STOP keyword processing for SMS
- [ ] 2Factor SMS provider (fallback)
- [ ] Provider failover logic
- [ ] Media upload for WhatsApp
- [ ] Template sync job for WhatsApp

## Architecture

```
Campaign Send Request
    ↓
Message Orchestrator
    ↓
Queue (BullMQ/Redis)
    ↓
Worker Processor
    ↓
Provider (SES/MSG91/Gupshup)
    ↓
Webhook Handler
    ↓
Update Message Status
```

## Notes

- All providers support bulk sending, but currently implemented as parallel individual sends for better tracking
- Message status is tracked in the `Message` model in the database
- Webhooks update message status asynchronously
- Failed messages are retried automatically (3 attempts)
- Consent is checked before queuing messages

