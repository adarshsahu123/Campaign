# Rate Limiting Strategy for VIZIQO

## ✅ What We Already Have:

### 1. **@nestjs/throttler Installed & Configured**

**Location:** `apps/api/src/app.module.ts`

```typescript
ThrottlerModule.forRoot([
  {
    name: 'short',
    ttl: 1000,      // 1 second
    limit: 10,      // 10 requests
  },
  {
    name: 'medium',
    ttl: 10000,     // 10 seconds
    limit: 50,      // 50 requests
  },
  {
    name: 'long',
    ttl: 60000,     // 1 minute
    limit: 100,     // 100 requests
  },
]),
```

### 2. **Currently Applied To:**
- ✅ Webhook endpoints (1000/min - high volume)
  - `/api/webhooks/ses`
  - `/api/webhooks/msg91`
  - `/api/webhooks/gupshup`

### 3. **NOT Applied To (Need to Add!):**
- ❌ Auth endpoints (login, register)
- ❌ Campaign creation/sending
- ❌ Test email sending
- ❌ Contact import
- ❌ Segment creation
- ❌ Template creation

---

## 🎯 Recommended Rate Limits (Industry Best Practices):

### **🔴 CRITICAL Endpoints (Prevent Abuse/Cost):**

#### 1. **Test Email Sending** 🔥 **MOST IMPORTANT**
```typescript
@Post(':id/send-test')
@UseGuards(JwtAuthGuard)
@Throttle({ short: { limit: 5, ttl: 60000 } })  // 5 per minute
@Throttle({ long: { limit: 50, ttl: 86400000 } }) // 50 per day
async sendTest() {
  // ...
}
```
**Why:** Costs real money (SES charges per email)

---

#### 2. **Campaign Sending** 💰
```typescript
@Post(':id/send')
@UseGuards(JwtAuthGuard)
@Throttle({ short: { limit: 5, ttl: 60000 } })  // 5 per minute
async send() {
  // ...
}
```
**Why:** Triggers bulk email sending (expensive!)

---

#### 3. **Contact Import** 📥
```typescript
@Post()
@UseGuards(JwtAuthGuard)
@Throttle({ short: { limit: 10, ttl: 60000 } })  // 10 per minute
async create() {
  // For CSV uploads (can be large)
}
```
**Why:** CPU-intensive operation

---

#### 4. **Campaign Creation** 📧
```typescript
@Post()
@UseGuards(JwtAuthGuard)
@Throttle({ medium: { limit: 20, ttl: 60000 } })  // 20 per minute
async create() {
  // ...
}
```
**Why:** Prevent spam campaign creation

---

### **🟡 IMPORTANT Endpoints (Prevent DoS):**

#### 5. **Login** 🔐 **HIGH PRIORITY**
```typescript
@Post('login')
@Public()
@Throttle({ short: { limit: 5, ttl: 60000 } })   // 5 per minute
@Throttle({ medium: { limit: 10, ttl: 600000 } }) // 10 per 10 min
async login() {
  // ...
}
```
**Why:** Prevent brute force attacks

---

#### 6. **Register** 📝
```typescript
@Post('register')
@Public()
@Throttle({ short: { limit: 3, ttl: 60000 } })   // 3 per minute
@Throttle({ medium: { limit: 10, ttl: 3600000 } }) // 10 per hour
async register() {
  // ...
}
```
**Why:** Prevent spam account creation

---

#### 7. **Password Reset** 🔑
```typescript
@Post('forgot-password')
@Public()
@Throttle({ short: { limit: 3, ttl: 60000 } })    // 3 per minute
@Throttle({ long: { limit: 5, ttl: 3600000 } })   // 5 per hour
async forgotPassword() {
  // ...
}
```
**Why:** Prevent email spam, DoS

---

### **🟢 STANDARD Endpoints (Normal Protection):**

#### 8. **All Other Endpoints** 🛡️
```typescript
// Global default (already configured)
// 100 requests per minute for standard operations
```

---

## 🛠️ **Implementation Strategy:**

### **Option 1: Per-Endpoint (Granular Control)** ✅ **RECOMMENDED**

**Pros:**
- Fine-grained control
- Different limits per endpoint
- Easy to adjust
- Clear and explicit

**How:**
```typescript
// campaigns.controller.ts
import { Throttle } from '@nestjs/throttler';

@Controller('campaigns')
export class CampaignsController {
  
  @Post()
  @UseGuards(JwtAuthGuard)
  @Throttle({ medium: { limit: 20, ttl: 60000 } })  // 20 per minute
  async create() { }
  
  @Post(':id/send')
  @UseGuards(JwtAuthGuard)
  @Throttle({ short: { limit: 5, ttl: 60000 } })    // 5 per minute
  async send() { }
  
  @Post(':id/send-test')
  @UseGuards(JwtAuthGuard)
  @Throttle({ short: { limit: 5, ttl: 60000 } })    // 5 per minute
  async sendTest() { }
  
  // Other endpoints use global default
}
```

---

### **Option 2: Controller-Level (Simpler)**

**Pros:**
- Apply to all endpoints at once
- Less code duplication

**Cons:**
- Less flexible
- Same limit for all endpoints

**How:**
```typescript
@Controller('campaigns')
@UseGuards(JwtAuthGuard)
@Throttle({ medium: { limit: 50, ttl: 60000 } })  // Apply to ALL
export class CampaignsController {
  // All endpoints get this limit
}
```

---

### **Option 3: Custom Decorator (Most Flexible)** 🚀 **BEST FOR SCALE**

**Pros:**
- Reusable presets
- Semantic naming
- Easy to change globally

**How:**
```typescript
// Create: apps/api/src/common/decorators/rate-limit.decorator.ts

import { applyDecorators } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

// Preset rate limits for common scenarios
export const RateLimits = {
  // Critical - costs money
  TEST_EMAIL: () => Throttle({ short: { limit: 5, ttl: 60000 } }),
  SEND_CAMPAIGN: () => Throttle({ short: { limit: 5, ttl: 60000 } }),
  
  // Important - prevent abuse
  AUTH_LOGIN: () => Throttle({ short: { limit: 5, ttl: 60000 } }),
  AUTH_REGISTER: () => Throttle({ short: { limit: 3, ttl: 60000 } }),
  PASSWORD_RESET: () => Throttle({ short: { limit: 3, ttl: 60000 } }),
  
  // Standard - normal operations
  CREATE_RESOURCE: () => Throttle({ medium: { limit: 20, ttl: 60000 } }),
  UPDATE_RESOURCE: () => Throttle({ medium: { limit: 30, ttl: 60000 } }),
  
  // Read-only - more permissive
  READ_RESOURCE: () => Throttle({ long: { limit: 100, ttl: 60000 } }),
  
  // High-volume - webhooks
  WEBHOOK: () => Throttle({ default: { limit: 1000, ttl: 60000 } }),
};

// Usage:
@Post(':id/send-test')
@UseGuards(JwtAuthGuard)
@RateLimits.TEST_EMAIL()
async sendTest() { }
```

---

## 📋 **Complete Rate Limiting Checklist:**

### **🔴 CRITICAL (Costs Money):**
- [ ] `/api/campaigns/:id/send-test` - 5/min
- [ ] `/api/campaigns/:id/send` - 5/min
- [ ] `/api/campaigns/:id/resend` - 5/min
- [ ] `/api/contacts/import` - 10/min (CSV upload)

### **🟡 IMPORTANT (Security):**
- [ ] `/api/auth/login` - 5/min, 10/10min
- [ ] `/api/auth/register` - 3/min, 10/hour
- [ ] `/api/auth/refresh` - 10/min
- [ ] `/api/auth/forgot-password` - 3/min, 5/hour
- [ ] `/api/auth/reset-password` - 5/min

### **🟢 STANDARD (Prevent Abuse):**
- [ ] `/api/campaigns` POST - 20/min
- [ ] `/api/contacts` POST - 30/min
- [ ] `/api/segments` POST - 20/min
- [ ] `/api/templates` POST - 20/min
- [ ] `/api/campaigns/:id/duplicate` - 10/min

### **✅ ALREADY PROTECTED:**
- [x] `/api/webhooks/ses` - 1000/min ✅
- [x] `/api/webhooks/msg91` - 1000/min ✅
- [x] `/api/webhooks/gupshup` - 1000/min ✅

---

## 🎯 **Recommended Implementation Order:**

### **Phase 1 - Critical (2 hours):**
1. Test email sending (5/min)
2. Campaign sending (5/min)
3. Login endpoint (5/min + failed attempt tracking)

### **Phase 2 - Important (1 hour):**
4. Register endpoint (3/min)
5. Password reset (3/min)
6. Contact import (10/min)

### **Phase 3 - Standard (1 hour):**
7. All POST endpoints (20-30/min)
8. Campaign duplicate (10/min)

---

## 💡 **Advanced Features (Optional):**

### **User-Specific Daily Limits:**
```typescript
// For test emails - track per user per day
async sendTest(dto: SendTestDto, userId: string) {
  // Check daily limit
  const testsSentToday = await this.getTestEmailCount(userId);
  
  if (testsSentToday >= 50) {
    throw new BadRequestException(
      'Daily test email limit reached (50). Resets at midnight.'
    );
  }
  
  // Send and log
}
```

### **Workspace-Based Limits:**
```typescript
// Different limits based on plan
const limits = {
  free: { testEmails: 10, campaigns: 5 },
  starter: { testEmails: 50, campaigns: 20 },
  pro: { testEmails: 200, campaigns: 100 },
  enterprise: { testEmails: -1, campaigns: -1 }, // unlimited
};
```

### **IP-Based Rate Limiting:**
```typescript
// For public endpoints (unsubscribe, webhooks)
@Throttle({ default: { limit: 100, ttl: 60000 } })
@Post('unsubscribe/confirm')
async unsubscribe() { }
```

---

## 📊 **Rate Limit Response:**

When limit is hit, user gets:
```json
{
  "statusCode": 429,
  "message": "ThrottlerException: Too Many Requests",
  "error": "Too Many Requests"
}
```

**We can customize this:**
```typescript
// Create custom exception filter
@Catch(ThrottlerException)
export class ThrottlerExceptionFilter implements ExceptionFilter {
  catch(exception: ThrottlerException, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    
    response.status(429).json({
      statusCode: 429,
      message: 'Rate limit exceeded. Please try again later.',
      retryAfter: 60, // seconds
      error: 'Too Many Requests',
    });
  }
}
```

---

## 🎯 **Bottom Line:**

### **Tool:** ✅ **@nestjs/throttler (already installed!)**

### **Where to Apply:**
1. 🔴 **Test emails** (5/min) - HIGHEST PRIORITY
2. 🔴 **Campaign sending** (5/min)
3. 🟡 **Login** (5/min) - Security
4. 🟡 **Register** (3/min) - Prevent spam
5. 🟢 **All POST endpoints** (20-30/min)

### **Best Approach:**
Create **custom decorators** (`@RateLimits.TEST_EMAIL()`) for reusable, semantic rate limits.

---

## 🚀 **Want me to implement this?**

I can:
1. Create `rate-limit.decorator.ts` with presets
2. Apply to all critical endpoints
3. Add daily limit tracking for test emails
4. Add custom error messages
5. Add rate limit headers in response

**Should I start?** This will take ~3-4 hours to do properly! 💪


