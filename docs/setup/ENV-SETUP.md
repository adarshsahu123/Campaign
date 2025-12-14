# Environment Setup for PostgreSQL Migration

## Required Environment Variables

Update your `.env` files with these PostgreSQL settings:

### Database Connection

```bash
# PostgreSQL + TimescaleDB (replaces MongoDB)
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"

# For production, use connection pooling:
# DATABASE_URL="postgresql://user:password@host:5432/database?schema=public&connection_limit=20&pool_timeout=30"
```

### Redis (No changes needed)

```bash
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

## Steps to Update

1. **Create/Update `apps/api/.env`:**
   ```bash
   DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"
   ```

2. **Create/Update `packages/database/.env`:**
   ```bash
   DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"
   ```

3. **Start Docker services:**
   ```bash
   docker-compose up -d
   ```

4. **Verify PostgreSQL is running:**
   ```bash
   docker-compose ps
   ```

## Connection Details

- **PostgreSQL:** localhost:5432
- **Database:** viziqo
- **Username:** viziqo
- **Password:** viziqo_dev_password
- **pgAdmin:** http://localhost:5050 (admin@viziqo.local / admin)
- **RedisInsight:** http://localhost:8001

## Production Setup

For production, use:
```bash
DATABASE_URL="postgresql://user:password@your-db-host:5432/viziqo_prod?schema=public&sslmode=require&connection_limit=20"
```

Recommended managed PostgreSQL + TimescaleDB providers:
- **Timescale Cloud** (Best for time-series)
- **Supabase** (Great free tier)
- **AWS RDS** (with TimescaleDB extension)
- **Digital Ocean** (Managed PostgreSQL)

