# 🔄 Environment Variables Consolidation

**Simplified environment variables - no duplication**

---

## ✅ What Changed

### Before (Duplicated):
```bash
WEB_URL=http://localhost:3000
APP_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000
GOOGLE_CALLBACK_URL=http://localhost:4000/api/v1/auth/google/callback
LINKEDIN_CALLBACK_URL=http://localhost:4000/api/v1/auth/linkedin/callback
```

### After (Consolidated):
```bash
# Single source of truth for frontend URL
FRONTEND_URL=http://localhost:3000

# API URL (OAuth callbacks auto-constructed from this)
API_URL=http://localhost:4000
# GOOGLE_CALLBACK_URL and LINKEDIN_CALLBACK_URL are auto-constructed
```

---

## 📋 Simplified Variables

### Required Variables:

| Variable | Purpose | Example |
|----------|---------|---------|
| **`FRONTEND_URL`** | Single source of truth for frontend | `https://your-app.vercel.app` |
| **`API_URL`** | API base URL (for OAuth callbacks) | `http://YOUR_EC2_IP:4000` |

### Auto-Constructed (No Need to Set):

| Variable | How It's Built | Example |
|----------|----------------|---------|
| `GOOGLE_CALLBACK_URL` | `${API_URL}/api/v1/auth/google/callback` | Auto-constructed |
| `LINKEDIN_CALLBACK_URL` | `${API_URL}/api/v1/auth/linkedin/callback` | Auto-constructed |

### Backward Compatible:

The code still checks for `WEB_URL` and `APP_URL` as fallbacks, so existing configs will work:

```typescript
// Priority order:
FRONTEND_URL → WEB_URL → APP_URL → 'http://localhost:3000'
```

---

## 📝 Updated `.env.production` Example

```bash
# Database (RDS)
DATABASE_URL="postgresql://viziqo_admin:password@viziqo-db-beta.xxxxx.us-east-1.rds.amazonaws.com:5432/viziqo?schema=viziqo"

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-strong-redis-password-here

# JWT Secrets
JWT_SECRET=your-super-secret-jwt-key-min-32-chars-change-in-production
JWT_REFRESH_SECRET=your-refresh-secret-min-32-chars-change-in-production

# Email Provider
SENDGRID_API_KEY=your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com

# WhatsApp (optional)
META_ACCESS_TOKEN=your-meta-token

# App URLs (SIMPLIFIED - no duplication!)
FRONTEND_URL=https://your-frontend-url.vercel.app  # Single frontend URL
API_URL=http://YOUR_EC2_PUBLIC_IP:4000  # OAuth callbacks auto-constructed from this

# OAuth (callbacks auto-constructed from API_URL)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
# GOOGLE_CALLBACK_URL is auto-constructed: ${API_URL}/api/v1/auth/google/callback

LINKEDIN_CLIENT_ID=your-linkedin-client-id
LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret
# LINKEDIN_CALLBACK_URL is auto-constructed: ${API_URL}/api/v1/auth/linkedin/callback
```

---

## 🔄 Migration Guide

### If You Have Existing Config:

**Old way:**
```bash
WEB_URL=https://app.vercel.app
APP_URL=https://app.vercel.app
FRONTEND_URL=https://app.vercel.app
CORS_ORIGIN=https://app.vercel.app
GOOGLE_CALLBACK_URL=https://api.example.com/api/v1/auth/google/callback
LINKEDIN_CALLBACK_URL=https://api.example.com/api/v1/auth/linkedin/callback
```

**New way (simplified):**
```bash
FRONTEND_URL=https://app.vercel.app
API_URL=https://api.example.com
# Callbacks auto-constructed!
```

---

## ✅ Benefits

1. **No Duplication**: One variable for frontend URL
2. **Auto-Construction**: OAuth callbacks built from `API_URL`
3. **Backward Compatible**: Old variables still work as fallbacks
4. **Easier Maintenance**: Update one variable instead of multiple
5. **Less Error-Prone**: No risk of mismatched URLs

---

## 📚 Where It's Used

### `FRONTEND_URL` is used for:
- ✅ CORS configuration
- ✅ WebSocket origins
- ✅ OAuth redirects (after callback)
- ✅ Email links (unsubscribe, invites, etc.)
- ✅ Password reset links
- ✅ Email verification links

### `API_URL` is used for:
- ✅ OAuth callback URLs (auto-constructed)
- ✅ Health checks
- ✅ API documentation

---

## 🎯 Summary

**Before**: 6 variables (WEB_URL, APP_URL, FRONTEND_URL, CORS_ORIGIN, GOOGLE_CALLBACK_URL, LINKEDIN_CALLBACK_URL)  
**After**: 2 variables (FRONTEND_URL, API_URL)

**Result**: 67% reduction in variables, no duplication! 🎉

