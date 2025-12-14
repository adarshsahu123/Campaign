# Webhook Local Development Setup

This guide explains how to configure webhooks for local development when your server isn't publicly accessible.

## 🎯 The Problem

External services (AWS SES, MSG91, Gupshup) need to send webhooks to your API, but `http://localhost:4000` isn't accessible from the internet.

## ✅ Solution: Use a Tunnel Service

We'll use a tunnel service to expose your local server to the internet with a public URL.

---

## Option 1: ngrok (Recommended) ⭐

### Installation

```bash
# Windows (using Chocolatey)
choco install ngrok

# Or download from https://ngrok.com/download
# Or using npm
npm install -g ngrok
```

### Setup

1. **Sign up for free account**: https://ngrok.com/signup
2. **Get your authtoken**: https://dashboard.ngrok.com/get-started/your-authtoken
3. **Configure ngrok**:
   ```bash
   ngrok config add-authtoken YOUR_AUTH_TOKEN
   ```

### Start Tunnel

```bash
# Expose port 4000 (your API port)
ngrok http 4000
```

You'll get a URL like:
```
Forwarding: https://abc123.ngrok.io -> http://localhost:4000
```

### Webhook URLs

- **SES**: `https://abc123.ngrok.io/api/v1/webhooks/ses`
- **MSG91**: `https://abc123.ngrok.io/api/v1/webhooks/msg91`
- **Gupshup**: `https://abc123.ngrok.io/api/v1/webhooks/gupshup`

### Keep URL Stable (Paid Feature)

Free ngrok URLs change every time. For stable URLs, use:
- **ngrok paid plan** (reserved domains)
- **ngrok config file** (see below)

### ngrok Config File

Create `ngrok.yml` in project root:

```yaml
version: "2"
authtoken: YOUR_AUTH_TOKEN
tunnels:
  api:
    addr: 4000
    proto: http
    # Optional: Use subdomain (requires paid plan)
    # subdomain: viziqo-dev
```

Then run:
```bash
ngrok start api
```

---

## Option 2: Cloudflare Tunnel (cloudflared) 🆓 Free

### Installation

```bash
# Windows
# Download from: https://github.com/cloudflare/cloudflared/releases
# Or using Chocolatey
choco install cloudflared

# Or using npm
npm install -g cloudflared
```

### Start Tunnel

```bash
cloudflared tunnel --url http://localhost:4000
```

You'll get a URL like:
```
https://random-words-1234.trycloudflare.com
```

### Webhook URLs

- **SES**: `https://random-words-1234.trycloudflare.com/api/v1/webhooks/ses`
- **MSG91**: `https://random-words-1234.trycloudflare.com/api/v1/webhooks/msg91`
- **Gupshup**: `https://random-words-1234.trycloudflare.com/api/v1/webhooks/gupshup`

**Note**: Cloudflare tunnels are free but URLs change each time.

---

## Option 3: localtunnel 🆓 Free

### Installation

```bash
npm install -g localtunnel
```

### Start Tunnel

```bash
# Expose port 4000
lt --port 4000

# Or with custom subdomain (if available)
lt --port 4000 --subdomain viziqo-dev
```

You'll get a URL like:
```
https://viziqo-dev.loca.lt
```

### Webhook URLs

- **SES**: `https://viziqo-dev.loca.lt/api/v1/webhooks/ses`
- **MSG91**: `https://viziqo-dev.loca.lt/api/v1/webhooks/msg91`
- **Gupshup**: `https://viziqo-dev.loca.lt/api/v1/webhooks/gupshup`

---

## 🔧 Configure Services

### 1. AWS SES Configuration Set

1. **Go to AWS SES Console** → Configuration Sets
2. **Create/Edit Configuration Set**
3. **Add Event Destination**:
   - **Event types**: Select all (Delivery, Bounce, Complaint, Open, Click)
   - **Destination type**: HTTPS endpoint
   - **Endpoint URL**: `https://your-tunnel-url.ngrok.io/api/v1/webhooks/ses`
   - **HTTP method**: POST
   - **Content type**: application/json

4. **Attach Configuration Set to your sending**:
   - Set `AWS_SES_CONFIG_SET` in `.env` to your config set name

### 2. MSG91 Webhook Setup

1. **Go to MSG91 Dashboard** → Settings → Webhooks
2. **Add Webhook URL**: `https://your-tunnel-url.ngrok.io/api/v1/webhooks/msg91`
3. **Select Events**: Delivery, Failure
4. **Save**

### 3. Gupshup Webhook Setup

1. **Go to Gupshup Dashboard** → Settings → Webhooks
2. **Add Webhook URL**: `https://your-tunnel-url.ngrok.io/api/v1/webhooks/gupshup`
3. **Select Events**: Delivery, Read, Reply, Failure
4. **Save**

---

## 🚀 Quick Start Script

Add to `package.json` in project root:

```json
{
  "scripts": {
    "dev:tunnel": "ngrok http 4000",
    "dev:api": "pnpm --filter @viziqo/api dev",
    "dev:all": "concurrently \"pnpm dev:api\" \"pnpm dev:tunnel\""
  }
}
```

Then run:
```bash
pnpm dev:all
```

---

## 📝 Environment Variables

Add to `apps/api/.env`:

```env
# Webhook Base URL (for local development with tunnel)
WEBHOOK_BASE_URL=https://your-tunnel-url.ngrok.io

# Or use ngrok URL from environment
WEBHOOK_BASE_URL=${NGROK_URL}

# API Base URL
API_URL=http://localhost:4000
```

---

## 🧪 Testing Webhooks Locally

### Manual Testing with curl

```bash
# Test SES webhook
curl -X POST http://localhost:4000/api/v1/webhooks/ses \
  -H "Content-Type: application/json" \
  -H "x-amz-sns-message-type: Notification" \
  -d '{
    "Type": "Notification",
    "Message": "{\"notificationType\":\"Delivery\",\"mail\":{\"messageId\":\"test-123\"}}"
  }'

# Test MSG91 webhook
curl -X POST http://localhost:4000/api/v1/webhooks/msg91 \
  -H "Content-Type: application/json" \
  -d '{
    "request_id": "test-123",
    "status": "delivered"
  }'

# Test Gupshup webhook
curl -X POST http://localhost:4000/api/v1/webhooks/gupshup \
  -H "Content-Type: application/json" \
  -d '{
    "messageId": "test-123",
    "status": "delivered"
  }'
```

### Using Postman

1. Import the webhook payloads
2. Set URL to your tunnel URL
3. Send test requests

---

## 🔍 Debugging

### Check if webhook is receiving requests

1. **Check API logs**:
   ```bash
   # In your API terminal, you should see:
   [WebhooksController] Received SES webhook
   [SESWebhookService] Message test-123 opened
   ```

2. **Check ngrok dashboard**:
   - Go to http://localhost:4040 (ngrok web interface)
   - See all incoming requests
   - Inspect request/response

3. **Check tunnel status**:
   ```bash
   # For ngrok
   curl http://localhost:4040/api/tunnels
   ```

---

## ⚠️ Important Notes

1. **URL Changes**: Free tunnel URLs change each time you restart. Update webhook URLs in provider dashboards.

2. **HTTPS Required**: Most providers require HTTPS. All tunnel services provide HTTPS.

3. **Rate Limits**: Free tunnels may have rate limits. For production, use a real domain.

4. **Security**: 
   - Don't commit tunnel URLs to git
   - Use environment variables
   - Consider adding webhook signature verification

5. **SES Subscription Confirmation**: 
   - When you first add a webhook URL, SES sends a subscription confirmation
   - You need to confirm it (or implement auto-confirmation)
   - See `webhooks.controller.ts` for handling

---

## 🎯 Recommended Setup for Development

1. **Use ngrok** (most reliable)
2. **Create ngrok config file** for easy startup
3. **Add helper script** to package.json
4. **Document your tunnel URL** in a local `.env.local` file (gitignored)
5. **Update provider webhook URLs** when tunnel URL changes

---

## 📚 Additional Resources

- [ngrok Documentation](https://ngrok.com/docs)
- [Cloudflare Tunnel Docs](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/)
- [AWS SES Event Publishing](https://docs.aws.amazon.com/ses/latest/dg/monitor-sending-activity.html)
- [MSG91 Webhooks](https://docs.msg91.com/reference/webhook)

---

## 🚨 Troubleshooting

### Webhook not receiving requests

1. ✅ Check tunnel is running
2. ✅ Verify URL is correct (including `/api/v1/webhooks/...`)
3. ✅ Check provider dashboard shows webhook as active
4. ✅ Check API logs for errors
5. ✅ Test with curl/Postman first

### SES subscription confirmation

If SES sends subscription confirmation:
1. Check ngrok web interface (http://localhost:4040)
2. Copy the `SubscribeURL` from the request
3. Visit it in browser to confirm
4. Or implement auto-confirmation in code

### CORS errors

If you see CORS errors:
- Check `main.ts` CORS configuration
- Ensure `APP_URL` matches your frontend URL
- Webhooks don't need CORS (they're server-to-server)

---

**Happy webhook testing! 🎉**


