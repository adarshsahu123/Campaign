# Complete Prisma Setup with Connection Pooling

## Step 1: Reset Database (Dev Only - Will Delete All Data)

Since you're in dev stage and don't mind losing data, let's reset everything properly:

```bash
cd packages/database

# Reset database and migrations (deletes all data)
pnpm prisma migrate reset --force
```

This will:
- Drop all tables
- Delete all migration history
- Recreate database from scratch
- Apply all migrations fresh

## Step 2: Configure Connection Pooling

### Update `packages/database/.env`:

```env
# Main database URL with connection pooling
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public&connection_limit=20&pool_timeout=30"

# Shadow database (same as main for dev)
SHADOW_DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public&connection_limit=5&pool_timeout=10"
```

**Connection Pool Parameters:**
- `connection_limit=20` - Max connections in pool (adjust based on your needs)
- `pool_timeout=30` - Timeout in seconds for getting a connection from pool
- For shadow database, use smaller pool (5 connections)

## Step 3: Recreate Initial Migration

After reset, create fresh migration:

```bash
cd packages/database

# Create initial migration
pnpm prisma migrate dev --name init_postgresql
```

This will:
- Create migration file
- Apply it to database
- Set up shadow database properly

## Step 4: Apply S3 Migration

```bash
# Create S3 fields migration
pnpm prisma migrate dev --name add_s3_key_and_tenant_fields
```

## Step 5: Verify Everything Works

```bash
# Check migration status
pnpm prisma migrate status

# Test creating a new migration (should work now)
pnpm prisma migrate dev --name test_migration --create-only
```

## Connection Pooling Benefits

### Why Connection Pooling?

1. **Performance**: Reuses existing connections instead of creating new ones
2. **Scalability**: Handles concurrent requests efficiently
3. **Resource Management**: Limits database connections (PostgreSQL default: 100)
4. **Reduced Latency**: No connection overhead for each query

### Recommended Pool Sizes

**Development:**
- Main: `connection_limit=20`
- Shadow: `connection_limit=5`

**Production:**
- Main: `connection_limit=50-100` (depending on traffic)
- Shadow: `connection_limit=10`

### How It Works

```
Without Pooling:
Request 1 → New Connection → Query → Close Connection
Request 2 → New Connection → Query → Close Connection
(High overhead, slow)

With Pooling:
Request 1 → Get from Pool → Query → Return to Pool
Request 2 → Get from Pool → Query → Return to Pool
(Fast, efficient)
```

## Prisma Connection Pooling

Prisma automatically uses connection pooling when you configure it in `DATABASE_URL`. The pool is managed by Prisma Client.

**Note:** Prisma Client creates a singleton connection pool per application instance, so all your services share the same pool efficiently.

## Production Considerations

For production, consider using a connection pooler like **PgBouncer** or **PgPool-II**:

```env
# With PgBouncer (transaction pooling mode)
DATABASE_URL="postgresql://user:pass@pgbouncer-host:6432/db?pgbouncer=true"
```

This provides:
- Better connection management
- Lower memory usage
- Higher connection limits
- Better for serverless environments





