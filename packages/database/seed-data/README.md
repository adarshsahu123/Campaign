# 🌱 VIZIQO Seed Data & Application Configuration

**All seed data is now in JSON format for consistency and ease of use.**

---

## 📁 **Seed Data Files**

| File | Purpose | Records | Format |
|------|---------|---------|--------|
| `email-templates.json` | Pre-built email templates | 8 templates | JSON |
| `rate-limits.json` | Rate limiting configurations | 12 limits | JSON |
| `seed.js` | Universal seeder script | - | JavaScript |

---

## 🚀 **Quick Start - Seed All Data**

```bash
# Navigate to database package
cd packages/database

# Seed all data (one command!)
node seed-data/seed.js

# Or use pnpm script from root
pnpm db:seed
```

**That's it!** ✅ All configuration data is now loaded.

---

## 📊 **What Gets Seeded**

### **1. Rate Limits** (`rate-limits.json`)

**12 default rate limiting rules:**

```json
{
  "key": "TEST_EMAIL",
  "limit": 5,
  "ttl": 60000,
  "description": "Test email sending",
  "category": "CRITICAL"
}
```

**Categories:**
- 🔴 **CRITICAL** - Costs money (TEST_EMAIL, SEND_CAMPAIGN)
- 🟡 **SECURITY** - Auth protection (AUTH_LOGIN, AUTH_REGISTER)
- 🟢 **RESOURCE** - CPU intensive (BULK_IMPORT)
- 🔵 **STANDARD** - Normal CRUD operations
- ⚪ **WEBHOOK** - External services (high volume)
- 🟣 **PUBLIC** - Public endpoints (unsubscribe, etc.)

### **2. Email Templates** (`email-templates.json`)

**8 professional templates:**

```json
{
  "name": "Welcome Email",
  "category": "Onboarding",
  "subject": "Welcome to {{companyName}}!",
  "blocks": [...]
}
```

**Categories:**
- 📧 Onboarding
- 📰 Newsletter
- 🛍️ E-commerce
- 📅 Events
- 💝 Seasonal

**Note:** Templates are loaded from file system by the API (not seeded to database).

---

## 🎯 **Seeder Commands**

### **Seed Everything**
```bash
node seed-data/seed.js
```

### **Seed Specific File**
```bash
# Seed only rate limits
node seed-data/seed.js rate-limits

# Add more targets as you add seeders:
# node seed-data/seed.js plans
# node seed-data/seed.js settings
```

### **Force Update Existing Data**
```bash
# Overwrite existing records
node seed-data/seed.js --force

# Or for specific file
node seed-data/seed.js rate-limits --force
```

---

## 📝 **How It Works**

```
┌──────────────────────┐
│  rate-limits.json    │  ← Seed data (JSON)
└──────────┬───────────┘
           │
           ↓
┌──────────────────────┐
│  seed.js             │  ← Universal seeder
│  (reads JSON)        │
└──────────┬───────────┘
           │
           ↓
┌──────────────────────┐
│  PostgreSQL          │  ← Database
│  RateLimitConfig     │
└──────────────────────┘
```

**Seeder Features:**
- ✅ Reads JSON files
- ✅ Checks for existing records (no duplicates)
- ✅ Optionally updates existing (`--force`)
- ✅ Detailed logging
- ✅ Error handling
- ✅ Extensible (easy to add new seeders)

---

## ➕ **Adding New Seed Data**

### **Step 1: Create JSON File**

Create `seed-data/plans.json`:

```json
{
  "version": "1.0.0",
  "description": "Subscription plans",
  "plans": [
    {
      "id": "plan_free",
      "name": "Free",
      "price": 0,
      "features": ["1000 emails/month"]
    },
    {
      "id": "plan_pro",
      "name": "Pro",
      "price": 49,
      "features": ["10000 emails/month", "Priority support"]
    }
  ]
}
```

### **Step 2: Add Seeder Function**

Edit `seed-data/seed.js`:

```javascript
async function seedPlans(force = false) {
  console.log('💳 Seeding Plans...');
  
  const filePath = path.join(__dirname, 'plans.json');
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  
  for (const plan of data.plans) {
    await prisma.plan.upsert({
      where: { id: plan.id },
      update: { ...plan, updatedAt: new Date() },
      create: plan,
    });
    console.log(`  ✅ ${plan.name}`);
  }
}

// Add to SEEDERS object
const SEEDERS = {
  'rate-limits': seedRateLimits,
  'plans': seedPlans,  // ← Add here
};
```

### **Step 3: Run Seeder**

```bash
# Seed only new data
node seed-data/seed.js plans

# Or seed everything
node seed-data/seed.js
```

**That's it!** Your new seed data is loaded. 🎉

---

## 🔄 **Update Seed Data**

### **Method 1: Edit JSON + Reseed (Recommended)**

```bash
# 1. Edit JSON file
nano seed-data/rate-limits.json

# 2. Update database
node seed-data/seed.js rate-limits --force
```

### **Method 2: Via API (Runtime)**

```bash
# Update via Admin API (no file edit needed)
PUT http://localhost:4000/api/v1/admin/rate-limits/TEST_EMAIL
{
  "limit": 20,
  "ttl": 60000,
  "reason": "Increased for Black Friday"
}
```

### **Method 3: Direct Database Update**

```sql
UPDATE "RateLimitConfig"
SET "limit" = 20, "updatedAt" = NOW()
WHERE "key" = 'TEST_EMAIL';
```

---

## ✅ **Verify Seeded Data**

### **Check Rate Limits**

```bash
# Via API
curl http://localhost:4000/api/v1/admin/rate-limits

# Via Database
docker exec -it postgres psql -U viziqo -d viziqo \
  -c "SELECT key, limit, ttl, category FROM \"RateLimitConfig\";"

# Expected: 12 rows
```

### **Check Email Templates**

```bash
# Via API
curl http://localhost:4000/api/v1/templates/system/all

# Via File System
cat packages/database/seed-data/email-templates.json | jq '.length'

# Expected: 8 templates
```

---

## 🎨 **JSON Format Standards**

All seed JSON files follow this structure:

```json
{
  "$schema": "./schemas/[type]-schema.json",  // Optional JSON schema
  "version": "1.0.0",                          // Version number
  "lastUpdated": "2025-12-10",                 // Last update date
  "description": "Human-readable description",
  "[dataType]": [                              // Array of records
    {
      "id": "unique_id",                       // Unique identifier
      // ... other fields
    }
  ]
}
```

**Benefits:**
- ✅ Easy to read and edit
- ✅ Version controlled (Git-friendly)
- ✅ Portable across environments
- ✅ No SQL dialect issues
- ✅ Can validate with JSON Schema
- ✅ Easy to parse in any language

---

## 🔐 **Security Best Practices**

### **✅ Safe to Commit**

These JSON files are safe to commit to Git:
- `email-templates.json` ✅
- `rate-limits.json` ✅
- `plans.json` ✅ (if you add it)

### **❌ NEVER Commit**

Do NOT add these to seed files:
- API keys or secrets
- Passwords (even hashed)
- Real user data
- Production credentials
- Personal information

**Use environment variables instead:**

```json
{
  "awsAccessKey": "{{FROM_ENV_AWS_ACCESS_KEY}}",
  "jwtSecret": "{{FROM_ENV_JWT_SECRET}}"
}
```

---

## 🧪 **Testing Seed Data**

### **Test Seeder Locally**

```bash
# 1. Reset database (⚠️ deletes all data!)
pnpm db:reset

# 2. Run migrations
pnpm db:migrate

# 3. Seed data
node seed-data/seed.js

# 4. Verify
node -e "
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  prisma.rateLimitConfig.count().then(count => {
    console.log('Rate limits:', count, '(expected: 12)');
    prisma.\$disconnect();
  });
"
```

### **Test in CI/CD**

```yaml
# .github/workflows/test.yml
- name: Seed test data
  run: node packages/database/seed-data/seed.js

- name: Verify seeded data
  run: |
    count=$(psql $DATABASE_URL -t -c "SELECT COUNT(*) FROM \"RateLimitConfig\"")
    if [ "$count" != "12" ]; then
      echo "Expected 12 rate limits, got $count"
      exit 1
    fi
```

---

## 🔧 **Troubleshooting**

### **Problem: Seeder fails with "module not found"**

```bash
# Make sure you're in the right directory
cd packages/database

# Install dependencies
pnpm install

# Run seeder
node seed-data/seed.js
```

### **Problem: "Table does not exist"**

```bash
# Run migrations first
pnpm db:migrate

# Then seed
node seed-data/seed.js
```

### **Problem: "Unique constraint violation"**

```bash
# Use --force to update existing records
node seed-data/seed.js --force

# Or delete and re-seed
psql -d viziqo -c "DELETE FROM \"RateLimitConfig\";"
node seed-data/seed.js
```

### **Problem: JSON parsing error**

```bash
# Validate JSON
cat seed-data/rate-limits.json | jq .

# Fix formatting
cat seed-data/rate-limits.json | jq '.' > temp.json
mv temp.json seed-data/rate-limits.json
```

---

## 📦 **Package.json Scripts**

Add these to `packages/database/package.json`:

```json
{
  "scripts": {
    "seed": "node seed-data/seed.js",
    "seed:force": "node seed-data/seed.js --force",
    "seed:rate-limits": "node seed-data/seed.js rate-limits"
  }
}
```

Then use:

```bash
pnpm seed              # Seed all
pnpm seed:force        # Force update
pnpm seed:rate-limits  # Seed specific
```

---

## 🎯 **Quick Reference**

```bash
# Seed all data
node seed-data/seed.js

# Seed specific file
node seed-data/seed.js rate-limits

# Force update existing
node seed-data/seed.js --force

# View available targets
node seed-data/seed.js unknown-target
# → Shows list of available seeders

# Verify data
curl http://localhost:4000/api/v1/admin/rate-limits
```

---

## 📚 **Related Documentation**

- **Database Guide:** `packages/database/README.md`
- **Config Index:** `APPLICATION-CONFIG-INDEX.md` (root)
- **Rate Limiting:** `docs/RATE-LIMITING-DATABASE-DRIVEN.md`
- **Project Status:** `Specs/viziqo_project_status.md`

---

## 🎉 **Summary**

**All seed data is now:**
- ✅ In JSON format (consistent)
- ✅ Easy to edit (no SQL knowledge needed)
- ✅ Version controlled (Git-friendly)
- ✅ Automatically seeded (one command)
- ✅ Updatable via API (no deployment)
- ✅ Well documented (this file!)

**To seed everything:**

```bash
cd packages/database
node seed-data/seed.js
```

**Done!** 🚀

---

**Last Updated:** 10 December 2025  
**Format:** JSON (universal)  
**Seeder:** JavaScript (Node.js)
