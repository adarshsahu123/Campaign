# 📐 VIZIQO Seed Data Structure

**Complete visual guide to all seed data formats**

---

## 📁 **Folder Structure**

```
packages/database/seed-data/
│
├── 📋 README.md                    ← You are here (How to feed data)
├── 📐 STRUCTURE.md                 ← This file (Data format reference)
├── ⚙️ seed.js                      ← Universal seeder script
│
├── 📧 email-templates.json         ← 8 pre-built email templates
└── ⏱️ rate-limits.json             ← 12 rate limiting configurations
```

---

## 📧 **Email Templates** (`email-templates.json`)

### **File Format:**

```json
[
  {
    "name": "String (unique)",
    "category": "Onboarding | Newsletter | Marketing | Events | E-commerce | Transactional | Engagement | Seasonal",
    "thumbnail": "String (path to image)",
    "subject": "String (supports {{variables}})",
    "blocks": [
      {
        "id": "String (unique within template)",
        "type": "text | image | button | divider | spacer",
        "content": {
          // Type-specific fields (see below)
        }
      }
    ]
  }
]
```

### **Block Types:**

#### **1. Text Block**
```json
{
  "id": "1",
  "type": "text",
  "content": {
    "text": "Your text content here",
    "align": "left | center | right"
  }
}
```

#### **2. Image Block**
```json
{
  "id": "2",
  "type": "image",
  "content": {
    "imageUrl": "https://example.com/image.jpg",
    "imageAlt": "Description of image",
    "align": "left | center | right"
  }
}
```

#### **3. Button Block**
```json
{
  "id": "3",
  "type": "button",
  "content": {
    "buttonText": "Click Here",
    "buttonUrl": "https://example.com",
    "buttonColor": "#3b82f6",
    "textColor": "#ffffff",
    "align": "left | center | right"
  }
}
```

#### **4. Divider Block**
```json
{
  "id": "4",
  "type": "divider",
  "content": {
    "align": "center"
  }
}
```

#### **5. Spacer Block**
```json
{
  "id": "5",
  "type": "spacer",
  "content": {
    "height": "20px"
  }
}
```

### **Variable Support:**

Templates can use these variables in subject and text blocks:
- `{{firstName}}` - Contact's first name
- `{{lastName}}` - Contact's last name
- `{{email}}` - Contact's email
- `{{companyName}}` - Your company name

**Example:**
```json
{
  "subject": "Welcome {{firstName}}!",
  "blocks": [
    {
      "type": "text",
      "content": {
        "text": "Hi {{firstName}}, welcome to {{companyName}}!"
      }
    }
  ]
}
```

---

## ⏱️ **Rate Limits** (`rate-limits.json`)

### **File Format:**

```json
{
  "$schema": "./schemas/rate-limits-schema.json",
  "version": "1.0.0",
  "lastUpdated": "2025-12-10",
  "description": "Human-readable description",
  "rateLimits": [
    {
      "id": "String (unique, prefixed with rlc_)",
      "key": "String (UPPER_SNAKE_CASE)",
      "limit": "Number (max requests)",
      "ttl": "Number (time window in milliseconds)",
      "description": "String (human-readable)",
      "category": "CRITICAL | SECURITY | RESOURCE | STANDARD | WEBHOOK | PUBLIC",
      "isActive": true
    }
  ]
}
```

### **Field Definitions:**

| Field | Type | Required | Description | Example |
|-------|------|----------|-------------|---------|
| `id` | String | ✅ Yes | Unique identifier | `rlc_test_email` |
| `key` | String | ✅ Yes | Rate limit key (UPPER_SNAKE_CASE) | `TEST_EMAIL` |
| `limit` | Number | ✅ Yes | Max requests allowed | `5` |
| `ttl` | Number | ✅ Yes | Time window in milliseconds | `60000` (1 min) |
| `description` | String | ⚠️ Optional | Human-readable description | `"Test email sending"` |
| `category` | Enum | ✅ Yes | Rate limit category | `CRITICAL` |
| `isActive` | Boolean | ✅ Yes | Enable/disable limit | `true` |

### **Categories:**

| Category | Use For | Example Keys |
|----------|---------|--------------|
| `CRITICAL` | Endpoints that cost money | `TEST_EMAIL`, `SEND_CAMPAIGN` |
| `SECURITY` | Auth & security endpoints | `AUTH_LOGIN`, `AUTH_REGISTER` |
| `RESOURCE` | CPU/memory intensive ops | `BULK_IMPORT` |
| `STANDARD` | Normal CRUD operations | `CREATE_RESOURCE`, `READ_RESOURCE` |
| `WEBHOOK` | External service webhooks | `WEBHOOK` |
| `PUBLIC` | Public endpoints (no auth) | `PUBLIC_ENDPOINT` |

### **TTL (Time To Live) Values:**

| Duration | Milliseconds | Use For |
|----------|--------------|---------|
| 1 second | 1000 | Very strict limits |
| 10 seconds | 10000 | Strict limits |
| 1 minute | 60000 | Standard (most common) |
| 5 minutes | 300000 | Moderate limits |
| 1 hour | 3600000 | Loose limits |

### **Limit Values (Best Practices):**

| Endpoint Type | Recommended Limit | Window |
|---------------|-------------------|--------|
| Test Email | 5-10 | 1 minute |
| Send Campaign | 5 | 1 minute |
| Login | 5 | 1 minute |
| Register | 3 | 1 minute |
| Import | 10 | 1 minute |
| Read (GET) | 60-100 | 1 minute |
| Write (POST/PUT) | 20-30 | 1 minute |
| Webhooks | 1000+ | 1 minute |

---

## 🎨 **JSON Schema Validation** (Optional)

You can validate your JSON files using JSON Schema:

### **Rate Limits Schema** (`schemas/rate-limits-schema.json`)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["version", "rateLimits"],
  "properties": {
    "version": {
      "type": "string",
      "pattern": "^\\d+\\.\\d+\\.\\d+$"
    },
    "lastUpdated": {
      "type": "string",
      "format": "date"
    },
    "description": {
      "type": "string"
    },
    "rateLimits": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["id", "key", "limit", "ttl", "category", "isActive"],
        "properties": {
          "id": {
            "type": "string",
            "pattern": "^rlc_"
          },
          "key": {
            "type": "string",
            "pattern": "^[A-Z_]+$"
          },
          "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 10000
          },
          "ttl": {
            "type": "integer",
            "minimum": 1000,
            "maximum": 3600000
          },
          "description": {
            "type": "string"
          },
          "category": {
            "type": "string",
            "enum": ["CRITICAL", "SECURITY", "RESOURCE", "STANDARD", "WEBHOOK", "PUBLIC"]
          },
          "isActive": {
            "type": "boolean"
          }
        }
      }
    }
  }
}
```

**Validate:**
```bash
# Install validator
npm install -g ajv-cli

# Validate
ajv validate -s schemas/rate-limits-schema.json -d rate-limits.json
```

---

## 📊 **Current Seed Data Summary**

### **Email Templates** (8 total)

| Name | Category | Blocks | Variables |
|------|----------|--------|-----------|
| Welcome Email | Onboarding | 7 | ✅ firstName, companyName |
| Monthly Newsletter | Newsletter | 8 | ✅ firstName |
| Product Launch | Marketing | 9 | ✅ firstName, companyName |
| Order Confirmation | E-commerce | 8 | ❌ None |
| Shipping Update | E-commerce | 6 | ❌ None |
| Event Invitation | Events | 7 | ✅ firstName |
| Event Reminder | Events | 6 | ❌ None |
| Holiday Greeting | Seasonal | 6 | ✅ firstName |

**Total Blocks:** 57 blocks across 8 templates

### **Rate Limits** (12 total)

| Key | Limit | Window | Category | Scope |
|-----|-------|--------|----------|-------|
| TEST_EMAIL | 5 | 1 min | CRITICAL | Per USER |
| SEND_CAMPAIGN | 5 | 1 min | CRITICAL | Per USER |
| AUTH_LOGIN | 5 | 1 min | SECURITY | Per IP |
| AUTH_REGISTER | 3 | 1 min | SECURITY | Per IP |
| AUTH_REFRESH | 10 | 1 min | SECURITY | Per USER |
| BULK_IMPORT | 10 | 1 min | RESOURCE | Per USER |
| CREATE_RESOURCE | 20 | 1 min | STANDARD | Per USER |
| UPDATE_RESOURCE | 30 | 1 min | STANDARD | Per USER |
| DUPLICATE_RESOURCE | 10 | 1 min | STANDARD | Per USER |
| READ_RESOURCE | 100 | 1 min | STANDARD | Per USER |
| WEBHOOK | 1000 | 1 min | WEBHOOK | Per IP |
| PUBLIC_ENDPOINT | 30 | 1 min | PUBLIC | Per IP |

**By Category:**
- 🔴 CRITICAL: 2
- 🟡 SECURITY: 3
- 🟢 RESOURCE: 1
- 🔵 STANDARD: 4
- ⚪ WEBHOOK: 1
- 🟣 PUBLIC: 1

---

## 🔄 **Data Flow**

```
┌─────────────────────────┐
│  JSON Files             │
│  (seed-data/*.json)     │
└────────┬────────────────┘
         │
         │ node seed.js
         ↓
┌─────────────────────────┐
│  seed.js                │
│  (Universal Loader)     │
└────────┬────────────────┘
         │
         │ INSERT/UPSERT
         ↓
┌─────────────────────────┐
│  PostgreSQL Database    │
│  - RateLimitConfig      │
└────────┬────────────────┘
         │
         │ API loads on startup
         ↓
┌─────────────────────────┐
│  Application            │
│  (Enforces limits)      │
└─────────────────────────┘
```

---

## 🎯 **Example: Add New Seed Data**

### **Step 1: Create JSON File**

Create `seed-data/plans.json`:

```json
{
  "version": "1.0.0",
  "lastUpdated": "2025-12-10",
  "description": "Subscription plans for VIZIQO",
  "plans": [
    {
      "id": "plan_free",
      "name": "Free",
      "slug": "free",
      "price": 0,
      "currency": "USD",
      "interval": "month",
      "features": {
        "emailsPerMonth": 1000,
        "contacts": 500,
        "campaigns": 10,
        "automation": false,
        "support": "Community"
      },
      "isActive": true
    },
    {
      "id": "plan_pro",
      "name": "Pro",
      "slug": "pro",
      "price": 49,
      "currency": "USD",
      "interval": "month",
      "features": {
        "emailsPerMonth": 10000,
        "contacts": 5000,
        "campaigns": 100,
        "automation": true,
        "support": "Priority Email"
      },
      "isActive": true
    },
    {
      "id": "plan_enterprise",
      "name": "Enterprise",
      "slug": "enterprise",
      "price": 199,
      "currency": "USD",
      "interval": "month",
      "features": {
        "emailsPerMonth": 100000,
        "contacts": 50000,
        "campaigns": -1,
        "automation": true,
        "support": "24/7 Phone & Email"
      },
      "isActive": true
    }
  ]
}
```

### **Step 2: Add Seeder Function**

Edit `seed-data/seed.js`:

```javascript
async function seedPlans(force = false) {
  console.log('💳 Seeding Subscription Plans...');
  
  const filePath = path.join(__dirname, 'plans.json');
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const plan of data.plans) {
    try {
      if (force) {
        await prisma.plan.upsert({
          where: { slug: plan.slug },
          update: { ...plan, updatedAt: new Date() },
          create: plan,
        });
        updated++;
        console.log(`  ✅ ${plan.name}: $${plan.price}/${plan.interval} (upserted)`);
      } else {
        const existing = await prisma.plan.findUnique({
          where: { slug: plan.slug },
        });

        if (existing) {
          skipped++;
          console.log(`  ⏭️  ${plan.name}: Already exists`);
        } else {
          await prisma.plan.create({ data: plan });
          created++;
          console.log(`  ✅ ${plan.name}: $${plan.price}/${plan.interval}`);
        }
      }
    } catch (error) {
      console.error(`  ❌ Failed to seed ${plan.name}:`, error.message);
    }
  }

  console.log(`\n✅ Plans: ${created} created, ${updated} updated, ${skipped} skipped`);
  return { created, updated, skipped };
}

// Add to SEEDERS object
const SEEDERS = {
  'rate-limits': seedRateLimits,
  'plans': seedPlans,  // ← Add this
};
```

### **Step 3: Run Seeder**

```bash
# Seed only plans
pnpm db:seed:plans

# Or seed everything
pnpm db:seed
```

**Done!** Your new seed data is loaded. 🎉

---

## 🎨 **JSON Format Best Practices**

### **1. Consistent Structure**

```json
{
  // Metadata (recommended)
  "version": "1.0.0",
  "lastUpdated": "YYYY-MM-DD",
  "description": "What this data is for",
  
  // Data array (required)
  "[dataType]": [
    {
      "id": "unique_id",
      // ... fields
    }
  ]
}
```

### **2. Field Naming**

- ✅ Use `camelCase` for field names
- ✅ Use `UPPER_SNAKE_CASE` for enum values
- ✅ Prefix IDs with type (`rlc_`, `plan_`, `tmpl_`)

```json
{
  "id": "rlc_test_email",     // ✅ Prefixed ID
  "key": "TEST_EMAIL",         // ✅ UPPER_SNAKE_CASE
  "isActive": true,            // ✅ camelCase
  "createdAt": "2025-12-10"    // ✅ ISO date
}
```

### **3. Data Types**

```json
{
  "stringField": "text value",
  "numberField": 123,
  "booleanField": true,
  "arrayField": ["item1", "item2"],
  "objectField": { "key": "value" },
  "dateField": "2025-12-10",
  "nullField": null
}
```

### **4. Comments in JSON**

JSON doesn't support comments, but you can use description fields:

```json
{
  "id": "rlc_test_email",
  "key": "TEST_EMAIL",
  "description": "Test email sending - costs money (SES charges)",  // ✅ Use description
  "limit": 5,
  "ttl": 60000
}
```

---

## 📦 **Adding New Seed Data Type**

Let's say you want to add **System Settings**:

### **1. Create JSON File** (`system-settings.json`)

```json
{
  "version": "1.0.0",
  "lastUpdated": "2025-12-10",
  "description": "Global system settings",
  "settings": [
    {
      "id": "set_company_name",
      "key": "company.name",
      "value": "VIZIQO",
      "type": "string",
      "description": "Company name displayed in emails",
      "category": "BRANDING",
      "isPublic": false
    },
    {
      "id": "set_support_email",
      "key": "support.email",
      "value": "support@viziqo.com",
      "type": "email",
      "description": "Support email address",
      "category": "CONTACT",
      "isPublic": true
    },
    {
      "id": "set_max_contacts",
      "key": "limits.maxContacts",
      "value": 10000,
      "type": "number",
      "description": "Maximum contacts per workspace",
      "category": "LIMITS",
      "isPublic": false
    }
  ]
}
```

### **2. Add Prisma Model** (if needed)

```prisma
model SystemSetting {
  id          String   @id @default(cuid())
  key         String   @unique
  value       String
  type        String   // string, number, boolean, json
  description String?
  category    String
  isPublic    Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  @@index([key])
  @@index([category])
}
```

### **3. Add Seeder to seed.js**

```javascript
async function seedSystemSettings(force = false) {
  console.log('⚙️ Seeding System Settings...');
  
  const filePath = path.join(__dirname, 'system-settings.json');
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  
  // ... same pattern as seedRateLimits
}

const SEEDERS = {
  'rate-limits': seedRateLimits,
  'system-settings': seedSystemSettings,  // ← Add this
};
```

### **4. Run Migration & Seed**

```bash
# Create migration for new model
pnpm db:migrate

# Seed new data
pnpm db:seed
```

---

## 🎯 **Complete Example: Rate Limit Entry**

```json
{
  "id": "rlc_test_email",              // Unique ID (prefixed)
  "key": "TEST_EMAIL",                  // Lookup key (used in code)
  "limit": 5,                           // Max 5 requests
  "ttl": 60000,                         // Per 60 seconds (1 minute)
  "description": "Test email sending - costs money (SES charges)",
  "category": "CRITICAL",               // Category for grouping
  "isActive": true                      // Can be disabled without deletion
}
```

**Maps to Database:**
```sql
INSERT INTO "RateLimitConfig" (
  id, key, limit, ttl, description, category, isActive, createdAt, updatedAt
) VALUES (
  'rlc_test_email',
  'TEST_EMAIL',
  5,
  60000,
  'Test email sending - costs money (SES charges)',
  'CRITICAL',
  true,
  NOW(),
  NOW()
);
```

**Used in Code:**
```typescript
@RateLimits.TEST_EMAIL()  // ← Uses key "TEST_EMAIL"
async sendTest() {
  // Rate limit: 5 per 60 seconds
}
```

---

## 📚 **File Format Comparison**

| Format | Pros | Cons | Use Case |
|--------|------|------|----------|
| **JSON** | ✅ Easy to read<br>✅ No code knowledge needed<br>✅ Git-friendly<br>✅ Portable | ❌ No comments<br>❌ No logic | **Reference data** (templates, configs) |
| **SQL** | ✅ Direct to DB<br>✅ Complex queries | ❌ Hard to read<br>❌ DB-specific<br>❌ Requires SQL knowledge | **One-time migrations** |
| **TypeScript** | ✅ Type safety<br>✅ Logic support<br>✅ IDE autocomplete | ❌ Requires compilation<br>❌ More complex | **Complex seed logic** |

**Verdict:** JSON is best for VIZIQO! ✅

---

## 🎉 **Summary**

**All seed data is now in JSON:**

```
seed-data/
├── email-templates.json    ← 8 templates (JSON) ✅
└── rate-limits.json        ← 12 limits (JSON) ✅
```

**Single command to seed everything:**

```bash
pnpm db:seed
```

**Easy to edit, version control, and maintain!** 🚀

---

**Last Updated:** 10 December 2025  
**Standard Format:** JSON (universal)  
**Seeder:** JavaScript (Node.js)

