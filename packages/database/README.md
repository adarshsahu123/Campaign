# @viziqo/database

MongoDB database package using Prisma ORM.

## Setup

### 1. MongoDB Connection

**Option A: MongoDB Atlas (Recommended)**
1. Create free account at https://www.mongodb.com/atlas
2. Create a cluster
3. Get connection string

**Option B: Local MongoDB**
1. Install MongoDB Community Edition
2. Start MongoDB service

### 2. Environment Variable

Add to your `.env` file:

```env
# MongoDB Atlas
DATABASE_URL="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/viziqo?retryWrites=true&w=majority"

# OR Local MongoDB
DATABASE_URL="mongodb://localhost:27017/viziqo"
```

### 3. Generate & Push

```bash
# Generate Prisma client
pnpm db:generate

# Push schema to MongoDB
pnpm db:push

# Open Prisma Studio (GUI)
pnpm db:studio
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm db:generate` | Generate Prisma client |
| `pnpm db:push` | Push schema to database |
| `pnpm db:studio` | Open Prisma Studio GUI |
| `pnpm db:seed` | Seed database with sample data |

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
