# VIZIQO – Technical Architecture & System Design

_Last updated: 28 Nov 2025_

## 1) Architecture Overview
**Goal:** Reliable, low-cost, horizontally scalable platform for Email, SMS (DLT), and WhatsApp campaigns with automation and analytics.

- **Frontend:** Next.js (App Router), TypeScript, Tailwind + ShadCN, React Query, i18n.
- **Backend:** NestJS monorepo (packages: api, workers, shared-lib, provider-adapters).
- **APIs:** REST + Webhooks (signed); GraphQL optional for internal admin tools.
- **Messaging Workers:** Queue-driven (BullMQ/Redis or SQS), separate workers per channel.
- **Data:** PostgreSQL primary; Redis cache/queues; object storage (S3/GCS) for assets; optional ClickHouse for analytics.
- **Providers:** SES for email; MSG91/2Factor/Kaleyra for SMS; Gupshup/360dialog for WhatsApp.
- **Infra:** Docker/Kubernetes (EKS), IaC via Terraform; GitHub Actions CI/CD.
- **Observability:** OpenTelemetry, Prometheus/Grafana, Sentry.

---

## 2) Service Topology
### 2.1 API Gateway (NestJS)
- Auth (JWT + refresh), RBAC, rate limits, request validation (class-validator), versioned routes.
- Tenancy resolution (domain/subdomain header → workspace/tenant).
- Upload endpoints (CSV/XLSX) streaming to S3; async import jobs.
- Billing endpoints (Razorpay/Stripe); invoice generation.

### 2.2 Campaign Service
- CRUD for campaigns, audiences, schedules.
- Preflight validation: DLT mapping, WA template status, link validation.
- Enqueue jobs → Message Orchestrator.

### 2.3 Message Orchestrator
- Batches contacts, resolves segments, expands variables, dedupes.
- Splits by channel; publishes per-channel jobs with idempotency keys.
- Backpressure controls (per-tenant caps, provider QPS limits).

### 2.4 Channel Workers
- **Email Worker:** SES send, retries, per-domain warmup.
- **SMS Worker:** Provider adapter, DLT header/template enforcement, STOP handling.
- **WA Worker:** BSP API send, media upload, template vars, tracking IDs.
- Circuit breaker + provider failover (primary→secondary).

### 2.5 Automation Engine
- Event-driven state machine.
- Triggers (contact.created, date.hit, tag.added, campaign.opened/clicked, webhook).
- Actions (send email/SMS/WA, delay, branch, tag ops, webhook call).
- Durable timers (Redis/SQS delayed jobs) with rehydration on failover.

### 2.6 Contacts Pipeline
- Import service (streaming CSV parser), validation, dedupe, enrichment hooks.
- Segment engine (stored JSON rules; compiled to SQL where possible).

### 2.7 Events & Analytics
- Ingestion of provider webhooks (SES/SMS/WA) → normalized events table.
- Aggregations (daily/hourly) → dashboards.
- Optional ClickHouse for high-volume read analytics.

### 2.8 Admin & Support
- Feature flags, limits, impersonation (audited), message trace viewer, provider health.

---

## 3) Data Model (Abbreviated)
```sql
Tenant(id, name, plan, trialStartAt, trialEndAt, trialConverted bool, createdAt)
Workspace(id, tenantId, name, settings jsonb)
User(id, tenantId, email, hash, role, is2faEnabled)

Contact(id, workspaceId, email, phone, firstName, lastName,
        geo jsonb, tags text[], custom jsonb, consentEmail bool,
        consentSMS bool, consentWA bool, createdAt, updatedAt, uniqueKey)

Segment(id, workspaceId, name, definition jsonb, isDynamic bool)

Campaign(id, workspaceId, name, channel, target jsonb, content jsonb,
         scheduleAt timestamptz, status, createdBy, review jsonb)

Message(id, campaignId, contactId, channel, provider, providerMsgId,
        status, errorCode, sendAt, deliverAt, openAt, clickAt, meta jsonb)

Flow(id, workspaceId, name, status, graph jsonb, version, createdBy)
FlowRun(id, flowId, contactId, nodeId, status, startedAt, finishedAt, ctx jsonb)

Wallet(workspaceId, smsCredits, waCredits, emailQuota)
Invoice(id, workspaceId, amount, gst, status, periodStart, periodEnd)

DLTProfile(id, workspaceId, peid, header, registered bool)
DLTTemplate(id, workspaceId, templateId, contentHash, vars jsonb, status)
WATemplate(id, workspaceId, bsp, name, category, lang, status, vars jsonb)

Event(id, workspaceId, type, messageId, contactId, provider, payload jsonb, ts)
```

Indexes: composite on (workspaceId, email/phone), GIN for tags/custom, btree on timestamps; partial indexes on active contacts.

---

## 4) Provider Integration Design
### 4.1 Adapter Pattern
- `IEmailProvider`, `ISMSProvider`, `IWAProvider` interfaces.
- Primary + fallback per tenant; weighted routing supported.

### 4.2 Email (SES)
- Domain verification API; DKIM/SPF guidance.
- Rate controller based on SES sending limits; warmup ladder.
- SNS webhooks → `/events/ses` → bounce/complaint handling.

### 4.3 SMS (MSG91/2Factor/Kaleyra)
- DLT enforcement middleware (require templateId + variables map).
- STOP keyword processor with auto-tagging + suppression list.
- DLR webhooks normalized to delivered/failed states.

### 4.4 WhatsApp (Gupshup/360dialog)
- Template sync cron; status cache.
- Media upload with signed URLs; message send tracking.
- Delivery/read webhooks; quality rating monitor.

---

## 5) Compliance & Consent
- Channel-level consent flags honored at send time.
- Unsubscribe/STOP pipeline updates suppression lists.
- DLT audit: store sent content hashes vs approved templates.
- WA categories (Marketing/Utility/Auth) enforced by template registry.

---

## 6) Security Architecture
- JWT access + refresh tokens; Argon2 password hashing.
- 2FA (TOTP) optional; IP allowlist per workspace (Pro/Agency).
- RBAC: roles (Owner, Manager, Editor, Analyst, ReadOnly) → route guards.
- TLS everywhere; HSTS; secure cookies for session pages.
- PII encryption at rest (column-level via pgcrypto/KMS). Secrets in AWS Secrets Manager.
- Signed webhooks (HMAC with timestamp); replay protection (nonce store).
- Audit logs for admin/support actions; immutable append-only table.

---

## 7) Performance & Scalability
- Queue-based sending with shard keys (workspaceId) to preserve order if needed.
- Batch size tuning per provider; dynamic throttle via provider health metrics.
- Read replicas for PostgreSQL; partition large tables by month.
- Caching: Redis for segments/materialized member IDs; LRU on template lookups.
- Horizontal autoscaling of workers (KEDA on queue depth).

---

## 8) Observability
- OpenTelemetry tracing across API→Orchestrator→Workers.
- Metrics: RPS, error rates, p95/99 latency, queue depth, provider success rates.
- Log aggregation (JSON) with correlation IDs; Sentry for exceptions.
- Synthetic monitors for key journeys (login, import, send, webhook ingest).

---

## 9) DevEx & CI/CD
- Monorepo with Nx or Turborepo; shared ESLint/Prettier configs.
- GitHub Actions: lint, test, build docker, push to ECR, deploy via ArgoCD.
- Feature flags for gradual rollout; canary deployments.
- Seed data & sandbox providers for E2E tests.

---

## 10) Data Lifecycle & DR
- Daily snapshots + PITR; retention 30–90 days.
- Multi-AZ Postgres; S3 versioning for assets.
- Runbook for region failover (optional warm standby).
- GDPR-lite/DPDP deletion workflows per contact/tenant.

---

## 11) API Surface (Selected)
**Auth**
- POST `/auth/login`, `/auth/register`, `/auth/refresh`

**Contacts**
- POST `/contacts/import` (multipart) → `importId`
- GET `/contacts?query=...` paginate
- PATCH `/contacts/:id`

**Segments**
- POST `/segments`, GET `/segments/:id/members`

**Campaigns**
- POST `/campaigns` (channel, content, target, scheduleAt)
- POST `/campaigns/:id/validate`
- POST `/campaigns/:id/send`
- GET `/campaigns/:id/metrics`

**Automation**
- POST `/flows`, POST `/flows/:id/enable`, GET `/flows/:id/runs`

**Billing**
- GET `/wallet`, POST `/wallet/topup` → payment order
- Webhooks: `/billing/razorpay`, `/billing/stripe`

**Events**
- POST `/events/ses`, `/events/sms/:provider`, `/events/wa/:bsp`

All webhooks require `X-VIZI-SIGNATURE` HMAC header.

---

## 12) Queue Contracts (Examples)
```json
// enqueue.send
{
  "jobId": "uuid",
  "workspaceId": "w_123",
  "channel": "sms",
  "campaignId": "c_456",
  "contactId": "ct_789",
  "variables": {"name": "Ankit", "code": "DIWALI20"},
  "providerPref": {"primary": "msg91", "fallback": "kaleyra"},
  "dlt": {"templateId": "TMP_001"}
}
```

---

## 13) Rate Limiting & Abuse Controls
- Token-bucket per IP and per workspace.
- Per-channel caps (hour/day); automatic backoff on high bounce/complaint.
- Content linter for spam terms; blocklist domains/phones.

---

## 14) Feature Flags & Config
- Central config service (env + DB flags).
- Examples: enable_WA, enable_inbox, provider_weights, warmup_max_rps.

---

## 15) Testing Strategy
- Unit tests (providers, validators, orchestrator).
- Contract tests with provider sandboxes/mocks.
- E2E pipeline: import → segment → send (sandbox) → webhook ingest → metrics.
- Load tests for 1M jobs/hour; chaos tests for provider outage.

---

## 16) Rollout & Environments
- Dev → Staging → Prod; feature toggles for beta customers.
- Seeded demo tenant for sales.

---

## 17) Security Reviews & Compliance
- Quarterly penetration tests.
- Dependency scanning (Snyk/GitHub Advanced Security).
- Access reviews (least privilege on AWS/IAM).

---

## 18) Open Questions / Future Work
- ClickHouse adoption threshold (events/day > 50M?).
- Multi-region active/active requirement for year 2.
- Bring-your-own-provider (BYOP) connectors for enterprise.

---

**End of Technical Architecture**

