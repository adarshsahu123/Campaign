# TimescaleDB Setup Guide

**How to enable TimescaleDB hypertables for optimal time-series performance**

---

## Quick Setup

After running the initial migration, enable TimescaleDB:

```bash
cd packages/database
pnpm prisma migrate deploy
```

This will automatically apply both migrations:
1. `init_postgresql` - Creates all tables
2. `enable_timescaledb_hypertables` - Converts tables to hypertables

---

## What Gets Enabled

### 1. Hypertables (Automatic Partitioning)
- `Message` - Partitioned by `queuedAt`
- `Event` - Partitioned by `timestamp`
- `AuditLog` - Partitioned by `timestamp`
- `WebhookBackup` - Partitioned by `receivedAt`
- `FormSubmission` - Partitioned by `createdAt`
- `WalletTransaction` - Partitioned by `createdAt`
- `InboxMessage` - Partitioned by `createdAt`

### 2. Data Retention Policies
- **Messages:** 90 days
- **Events:** 180 days (6 months)
- **Audit Logs:** 1 year
- **Webhook Backups:** 30 days
- **Form Submissions:** 2 years
- **Wallet Transactions:** Forever (no retention)

### 3. Compression (90%+ Storage Savings)
- **Messages:** Compress after 7 days
- **Events:** Compress after 7 days
- **Audit Logs:** Compress after 30 days
- **Webhook Backups:** Compress after 7 days

### 4. Continuous Aggregates (Fast Analytics)
- `message_stats_hourly` - Hourly message statistics
- `campaign_stats_daily` - Daily campaign statistics

---

## Fresh Database Setup

### Step 1: Reset Database (if needed)

```bash
cd packages/database
pnpm db:migrate:reset
```

This will:
- Drop all tables
- Apply all migrations in order
- Enable TimescaleDB automatically

### Step 2: Verify Setup

```bash
# Check migration status
pnpm db:migrate:status

# Should show:
# ✅ init_postgresql
# ✅ enable_timescaledb_hypertables
```

---

## Benefits

✅ **10-100x faster** time-series queries  
✅ **90%+ storage savings** via compression  
✅ **Automatic data cleanup** via retention policies  
✅ **Instant dashboard analytics** via continuous aggregates  

---

## Manual Setup (Alternative)

If you need to run TimescaleDB setup manually:

```bash
# Using the SQL script
psql -h localhost -U viziqo -d viziqo -f scripts/enable-timescaledb.sql
```

---

## Verification

Check if hypertables are enabled:

```sql
-- List all hypertables
SELECT * FROM timescaledb_information.hypertables;

-- Check compression status
SELECT * FROM timescaledb_information.compressed_hypertable_stats;

-- Check retention policies
SELECT * FROM timescaledb_information.jobs WHERE proc_name = 'policy_retention';
```

---

## Notes

- TimescaleDB extension is enabled in the initial migration
- Hypertables are created in a separate migration (after tables exist)
- All setup is tracked by Prisma migrations
- Fresh database = just run migrations in order

