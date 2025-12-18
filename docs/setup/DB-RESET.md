# 🗄️ Database Reset (Fresh DB) — VIZIQO

_Last updated: December 18, 2025_

This guide helps you **wipe and recreate** your local PostgreSQL database cleanly.

## ⚠️ Warning

This will **delete all local database data** (Docker volumes). Only do this if you are okay losing local data.

---

## ✅ Option A (Recommended): Reset Docker volumes (fresh Postgres + Redis)

From repo root (`C:\Ankit\Projects\Campaign`):

```bash
# Stop containers AND delete volumes (fresh database)
docker-compose down -v

# Start containers again
docker-compose up -d

# Verify containers are healthy
docker-compose ps
```

---

## ✅ Apply migrations (fresh schema)

```bash
# Generate Prisma clients
pnpm db:generate

# Apply migrations (non-interactive; applies committed migrations only)
pnpm db:migrate:deploy

# Check status (should show no pending migrations)
pnpm db:migrate:status
```

---

## ✅ Seed sample data (optional)

```bash
pnpm db:seed
```

---

## 🔍 Verify database is reachable

You can verify via pgAdmin:
- pgAdmin: `http://localhost:5050`
- Server: `viziqo-postgres` (host `localhost`, port `5432`)
- DB: `viziqo`

Run:

```sql
SELECT version();
```

---

## 🧠 Notes about schema

We use a custom schema:

```env
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=viziqo"
```

Make sure your `.env`/env file matches this.



