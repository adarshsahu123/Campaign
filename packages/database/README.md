# @viziqo/database

PostgreSQL database package using Prisma ORM with TimescaleDB extension.

## Setup

### 1. PostgreSQL Connection

**Option A: Docker (Recommended)**
```bash
# Start PostgreSQL + Redis
docker-compose up -d
```

**Option B: Local PostgreSQL**
1. Install PostgreSQL 16+
2. Install TimescaleDB extension
3. Create database: `CREATE DATABASE viziqo;`
4. Enable extension: `CREATE EXTENSION IF NOT EXISTS timescaledb;`

### 2. Environment Variable

Add to your `.env` file:

```env
# PostgreSQL (Docker)
DATABASE_URL="postgresql://viziqo:viziqo_dev_password@localhost:5432/viziqo?schema=public"

# OR Local PostgreSQL
DATABASE_URL="postgresql://postgres:password@localhost:5432/viziqo?schema=public"
```

### 3. Generate & Migrate

```bash
# Generate Prisma client
pnpm db:generate

# Run database migrations
pnpm db:migrate

# Open Prisma Studio (GUI)
pnpm db:studio
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm db:generate` | Generate Prisma client |
| `pnpm db:migrate` | Run database migrations |
| `pnpm db:push` | Push schema changes (dev only) |
| `pnpm db:studio` | Open Prisma Studio GUI |
| `pnpm db:seed` | Seed database with sample data |
| `pnpm db:reset` | Reset database (⚠️ deletes all data) |

## Schema

The schema is defined in `prisma/schema.prisma` and includes:

- **Tenant & Workspace** - Multi-tenancy support
- **User & Auth** - Authentication with refresh tokens
- **Contact & Segment** - Contact management
- **Campaign & Message** - Email/SMS/WhatsApp campaigns
- **Template** - Reusable templates
- **Automation** - Workflow automation
- **Form** - Lead capture forms
- **Inbox** - WhatsApp conversations
- **Billing** - Wallet & invoices
- **Event** - Analytics events

## TimescaleDB

TimescaleDB extension is enabled for time-series data optimization. Tables like `Message`, `Event`, and `AuditLog` can be converted to hypertables for better performance.

**Note:** Hypertables require composite primary keys. See migration guide for details.

## Migration from MongoDB

If migrating from MongoDB, see:
- [docs/setup/MIGRATION-GUIDE.md](../../docs/setup/MIGRATION-GUIDE.md)
