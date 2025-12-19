-- ===========================================
-- VIZIQO PostgreSQL + TimescaleDB Initialization
-- ===========================================

-- Enable TimescaleDB extension (required by Prisma schema)
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Note: Other extensions (uuid-ossp, pg_trgm, btree_gin) are now managed by Prisma migrations
-- This ensures Prisma tracks all extensions and prevents drift detection issues

-- ===========================================
-- SETUP COMPLETE
-- Prisma will handle the rest via migrations
-- ===========================================

-- Note: After Prisma creates tables, run these commands to enable TimescaleDB:
--
-- SELECT create_hypertable('Event', 'timestamp', if_not_exists => TRUE);
-- SELECT create_hypertable('Message', 'queuedAt', if_not_exists => TRUE);
-- SELECT create_hypertable('AuditLog', 'timestamp', if_not_exists => TRUE);
-- SELECT create_hypertable('WebhookBackup', 'receivedAt', if_not_exists => TRUE);
--
-- These will be applied automatically by migration script

