-- ===========================================
-- VIZIQO PostgreSQL + TimescaleDB Initialization
-- ===========================================

-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Enable UUID extension for CUID compatibility
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable PG_TRGM for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Enable BTREE_GIN for composite indexes
CREATE EXTENSION IF NOT EXISTS btree_gin;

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

