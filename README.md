# VIZIQO - Modern Marketing Automation Platform

<div align="center">
  <h3>📧 Email • 📱 SMS • 💬 WhatsApp</h3>
  <p><strong>Better than Customer.io, ActiveCampaign, Drip & Mailchimp</strong></p>
  <p>Built for India 🇮🇳 | Powered by AI 🤖 | Lightning Fast ⚡</p>
</div>

---

## 🎯 **Why VIZIQO?**

**The First TRUE Omnichannel Platform:**
- 📧 **Email** - Drag & drop builder, unlimited contacts
- 📱 **SMS** - DLT compliant (India-first)
- 💬 **WhatsApp** - Native integration (70-90% open rates!)

**Competitive Advantages:**
1. 🇮🇳 **India-First Design** - DLT, Hindi, festivals, ₹999 pricing (vs $100)
2. 🤖 **Real AI** - GPT-4 content generation, ML optimization
3. ⚡ **10x Faster** - <500ms page loads (competitors: 3+ seconds)
4. 💰 **Fair Pricing** - Unlimited contacts, transparent pricing
5. 🎨 **Modern UI** - 2025 design standards (beautiful!)
6. 🔥 **WhatsApp-First** - Best WhatsApp marketing tool in the world

**Launch:** January 2026 | **Built for:** Indian businesses & beyond

> 📖 **Quick Overview:** See [QUICK-SUMMARY.md](./QUICK-SUMMARY.md)  
> 📊 **Full Status:** See [Specs/viziqo_project_status.md](./Specs/viziqo_project_status.md)  
> 🎯 **Strategy:** See [STRATEGIC-DECISIONS.md](./STRATEGIC-DECISIONS.md)

---

## 🚀 Quick Start

### Prerequisites

- Node.js 22+
- pnpm 9+
- MongoDB 7+ (local or MongoDB Atlas)
- Redis (optional, for queues)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/viziqo.git
cd viziqo

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your MongoDB connection string
```

### MongoDB Setup

**Option 1: MongoDB Atlas (Recommended)**
```env
DATABASE_URL="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/viziqo"
```

**Option 2: Local MongoDB**
```env
DATABASE_URL="mongodb://localhost:27017/viziqo"
```

### Run the Project

```bash
# Generate Prisma client
pnpm db:generate

# Push database schema to MongoDB
pnpm db:push

# Start development servers
pnpm dev
```

### Access Points

- **Frontend**: http://localhost:3000
- **API**: http://localhost:4000
- **API Docs**: http://localhost:4000/docs

---

## 📁 Project Structure

```
viziqo/
├── apps/
│   ├── web/                 # Next.js frontend
│   │   ├── src/
│   │   │   ├── app/         # App router pages
│   │   │   ├── components/  # React components
│   │   │   ├── hooks/       # Custom hooks
│   │   │   └── lib/         # Utilities
│   │   └── ...
│   │
│   └── api/                 # NestJS backend
│       ├── src/
│       │   ├── modules/     # Feature modules
│       │   │   ├── auth/
│       │   │   ├── users/
│       │   │   ├── contacts/
│       │   │   ├── campaigns/
│       │   │   └── ...
│       │   └── common/      # Shared utilities
│       └── ...
│
├── packages/
│   ├── config/              # Shared configuration
│   │   └── src/
│   │       ├── app.config.ts
│   │       ├── features.config.ts
│   │       ├── channels.config.ts
│   │       ├── plans.config.ts
│   │       └── ...
│   │
│   └── database/            # Prisma schema & client
│       └── prisma/
│           └── schema.prisma
│
└── specs/                   # Product specifications
```

---

## 🎨 Tech Stack

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS + shadcn/ui
- **State**: Zustand + React Query
- **Animations**: Framer Motion
- **Icons**: Lucide React

### Backend
- **Framework**: NestJS 10
- **Database**: MongoDB + Prisma
- **Auth**: JWT + Passport
- **Queue**: BullMQ (Redis)
- **Docs**: Swagger/OpenAPI

### Infrastructure
- **Monorepo**: Turborepo
- **Package Manager**: pnpm
- **CI/CD**: GitHub Actions
- **Deploy**: Docker/Kubernetes

### Messaging Providers
- **Email**: SendGrid (primary), AWS SES (future backup)
- **SMS**: AWS SNS + MSG91 (India DLT compliant)
- **WhatsApp**: Meta Business API (BSP integration)
- **Architecture**: Multi-provider with automatic failover

---

## 🔧 Configuration

Everything in VIZIQO is **configuration-driven**:

### Feature Flags
```typescript
// packages/config/src/features.config.ts
{
  key: 'channel.whatsapp',
  enabled: true,
  plans: ['pro', 'agency', 'enterprise'],
}
```

### Pricing Plans
```typescript
// packages/config/src/plans.config.ts
{
  id: 'pro',
  name: 'Pro',
  price: 499,
  currency: 'INR',
  features: [...],
  limits: { contacts: 200000, ... }
}
```

### Channel Settings
```typescript
// packages/config/src/channels.config.ts
{
  id: 'sms',
  name: 'SMS',
  enabled: true,
  providers: ['msg91', 'twofactor', 'kaleyra'],
  defaultProvider: 'msg91',
}
```

---

## 📊 Features

### Campaigns
- ✅ Email campaigns with drag-drop builder
- ✅ SMS campaigns with DLT compliance
- ✅ WhatsApp template campaigns
- ✅ A/B testing
- ✅ Smart send time optimization

### Contacts
- ✅ Import from CSV/Excel
- ✅ Dynamic segmentation
- ✅ Custom fields & tags
- ✅ Consent management

### Automation
- ✅ Visual flow builder
- ✅ Multi-channel journeys
- ✅ Behavioral triggers
- ✅ Pre-built templates

### Analytics
- ✅ Real-time dashboards
- ✅ Channel performance
- ✅ Campaign reports
- ✅ Export to CSV/PDF

---

## 🔐 Security

- JWT authentication with refresh tokens
- Role-based access control (RBAC)
- Rate limiting & DDoS protection
- Data encryption at rest
- GDPR/DPDP compliance ready

---

## 📝 API Documentation

API documentation is available at `/docs` when running the API server.

### Key Endpoints

```
POST   /api/v1/auth/register     # Register new user
POST   /api/v1/auth/login        # Login
POST   /api/v1/auth/refresh      # Refresh tokens

GET    /api/v1/contacts          # List contacts
POST   /api/v1/contacts/import   # Import contacts

GET    /api/v1/campaigns         # List campaigns
POST   /api/v1/campaigns         # Create campaign
POST   /api/v1/campaigns/:id/send # Send campaign

GET    /api/v1/analytics/dashboard # Dashboard stats
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests
5. Submit a pull request

---

## 📄 License

Copyright © 2025 VIZIQO Technologies. All rights reserved.

---

<div align="center">
  <p>Built with ❤️ for Indian businesses</p>
</div>

