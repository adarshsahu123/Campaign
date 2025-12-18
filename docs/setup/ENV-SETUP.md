# Environment Setup for PostgreSQL Migration

## Required Environment Variables

Update your `.env` files with these PostgreSQL settings:

### Database Connection

```bash
# PostgreSQL (replaces MongoDB)
# Note: we use schema=viziqo (not public)
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=viziqo"

# For production, use connection pooling:
# DATABASE_URL="postgresql://user:password@host:5432/database?schema=public&connection_limit=20&pool_timeout=30"
```

## OAuth (Google + LinkedIn)

These are optional, but required if you want social login.

### API (`apps/api/.env`)

```bash
# Where the web app is hosted (used for OAuth redirect back to UI)
WEB_URL="http://localhost:3000"

# Google OAuth
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."
GOOGLE_CALLBACK_URL="http://localhost:4000/api/v1/auth/google/callback"

# LinkedIn OAuth
LINKEDIN_CLIENT_ID="..."
LINKEDIN_CLIENT_SECRET="..."
LINKEDIN_CALLBACK_URL="http://localhost:4000/api/v1/auth/linkedin/callback"
```

### Provider console redirect URIs
- **Google**: `http://localhost:4000/api/v1/auth/google/callback`
- **LinkedIn**: `http://localhost:4000/api/v1/auth/linkedin/callback`

### Redis (No changes needed)

```bash
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

## Steps to Update

1. **Create/Update `apps/api/.env`:**
   ```bash
   DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=viziqo"
   ```

2. **Create/Update `packages/database/.env`:**
   ```bash
   DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=viziqo"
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

Recommended managed PostgreSQL providers:
- **Supabase** (Great free tier)
- **AWS RDS**
- **Digital Ocean** (Managed PostgreSQL)

## S3 uploads (campaign images)

Campaign images are embedded in emails, so they must be **publicly readable** (email clients fetch without auth).

### Important: buckets that do NOT allow ACLs

If you see: **"The bucket does not allow ACLs"**, your bucket has Object Ownership set to **Bucket owner enforced**.
In that mode, S3 ACLs are disabled and `public-read` ACL uploads will fail.

✅ Fix:
- Do **not** set ACLs during upload (API should only `PutObject`)
- Use a **Bucket Policy** (or CloudFront) to allow public `GetObject` only for campaign images

Example bucket policy scope for VIZIQO campaign images:
- Upload path pattern: `/{tenantId}/{workspaceId}/campaigns/{file}`
- Bucket policy resource: `arn:aws:s3:::YOUR_BUCKET/*/*/campaigns/*`

