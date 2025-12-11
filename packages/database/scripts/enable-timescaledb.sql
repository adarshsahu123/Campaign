-- ===========================================
-- Enable TimescaleDB Hypertables
-- Run this after initial migration
-- ===========================================

-- Convert time-series tables to hypertables
-- This enables automatic partitioning and time-series optimizations

SELECT create_hypertable('"Message"', 'queuedAt', if_not_exists => TRUE);
SELECT create_hypertable('"Event"', 'timestamp', if_not_exists => TRUE);
SELECT create_hypertable('"AuditLog"', 'timestamp', if_not_exists => TRUE);
SELECT create_hypertable('"WebhookBackup"', 'receivedAt', if_not_exists => TRUE);
SELECT create_hypertable('"FormSubmission"', 'createdAt', if_not_exists => TRUE);
SELECT create_hypertable('"WalletTransaction"', 'createdAt', if_not_exists => TRUE);
SELECT create_hypertable('"InboxMessage"', 'createdAt', if_not_exists => TRUE);

-- Set up data retention policies
-- Automatically delete old data to save storage

-- Keep messages for 90 days
SELECT add_retention_policy('"Message"', INTERVAL '90 days', if_not_exists => TRUE);

-- Keep events for 180 days (6 months)
SELECT add_retention_policy('"Event"', INTERVAL '180 days', if_not_exists => TRUE);

-- Keep audit logs for 1 year
SELECT add_retention_policy('"AuditLog"', INTERVAL '1 year', if_not_exists => TRUE);

-- Keep webhook backups for 30 days
SELECT add_retention_policy('"WebhookBackup"', INTERVAL '30 days', if_not_exists => TRUE);

-- Keep form submissions for 2 years
SELECT add_retention_policy('"FormSubmission"', INTERVAL '2 years', if_not_exists => TRUE);

-- Keep wallet transactions forever (no retention policy)

-- Enable compression (saves 90%+ storage)
-- Compress data older than 7 days

ALTER TABLE "Message" SET (
  timescaledb.compress,
  timescaledb.compress_segmentby = 'campaignId,contactId',
  timescaledb.compress_orderby = 'queuedAt DESC'
);

ALTER TABLE "Event" SET (
  timescaledb.compress,
  timescaledb.compress_segmentby = 'workspaceId,type',
  timescaledb.compress_orderby = 'timestamp DESC'
);

ALTER TABLE "AuditLog" SET (
  timescaledb.compress,
  timescaledb.compress_segmentby = 'userId',
  timescaledb.compress_orderby = 'timestamp DESC'
);

ALTER TABLE "WebhookBackup" SET (
  timescaledb.compress,
  timescaledb.compress_segmentby = 'provider',
  timescaledb.compress_orderby = 'receivedAt DESC'
);

-- Set up automatic compression policies
-- Compress chunks older than 7 days

SELECT add_compression_policy('"Message"', INTERVAL '7 days', if_not_exists => TRUE);
SELECT add_compression_policy('"Event"', INTERVAL '7 days', if_not_exists => TRUE);
SELECT add_compression_policy('"AuditLog"', INTERVAL '30 days', if_not_exists => TRUE);
SELECT add_compression_policy('"WebhookBackup"', INTERVAL '7 days', if_not_exists => TRUE);

-- Create continuous aggregates for fast analytics
-- Pre-calculate metrics for instant dashboard loads

CREATE MATERIALIZED VIEW IF NOT EXISTS message_stats_hourly
WITH (timescaledb.continuous) AS
SELECT 
  time_bucket('1 hour', "queuedAt") AS bucket,
  "campaignId",
  "channel",
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE "status" = 'DELIVERED') as delivered,
  COUNT(*) FILTER (WHERE "status" = 'OPENED') as opened,
  COUNT(*) FILTER (WHERE "status" = 'CLICKED') as clicked,
  COUNT(*) FILTER (WHERE "status" = 'BOUNCED') as bounced,
  COUNT(*) FILTER (WHERE "status" = 'FAILED') as failed
FROM "Message"
GROUP BY bucket, "campaignId", "channel"
WITH NO DATA;

-- Refresh policy: update every hour
SELECT add_continuous_aggregate_policy('message_stats_hourly',
  start_offset => INTERVAL '3 hours',
  end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '1 hour',
  if_not_exists => TRUE
);

-- Create view for daily campaign stats
CREATE MATERIALIZED VIEW IF NOT EXISTS campaign_stats_daily
WITH (timescaledb.continuous) AS
SELECT 
  time_bucket('1 day', "queuedAt") AS day,
  "campaignId",
  COUNT(*) as total_sent,
  COUNT(*) FILTER (WHERE "deliveredAt" IS NOT NULL) as delivered,
  COUNT(*) FILTER (WHERE "openedAt" IS NOT NULL) as opened,
  COUNT(*) FILTER (WHERE "clickedAt" IS NOT NULL) as clicked,
  AVG(EXTRACT(EPOCH FROM ("deliveredAt" - "queuedAt"))) as avg_delivery_time_seconds,
  AVG(EXTRACT(EPOCH FROM ("openedAt" - "sentAt"))) FILTER (WHERE "openedAt" IS NOT NULL) as avg_open_time_seconds
FROM "Message"
GROUP BY day, "campaignId"
WITH NO DATA;

-- Refresh daily stats every 6 hours
SELECT add_continuous_aggregate_policy('campaign_stats_daily',
  start_offset => INTERVAL '1 week',
  end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '6 hours',
  if_not_exists => TRUE
);

-- Success message
DO $$
BEGIN
  RAISE NOTICE '✅ TimescaleDB hypertables enabled successfully!';
  RAISE NOTICE '✅ Compression policies configured';
  RAISE NOTICE '✅ Retention policies configured';
  RAISE NOTICE '✅ Continuous aggregates created';
  RAISE NOTICE '';
  RAISE NOTICE 'Your database is now optimized for:';
  RAISE NOTICE '  • 10-100x faster time-series queries';
  RAISE NOTICE '  • 90%+ storage savings via compression';
  RAISE NOTICE '  • Automatic data cleanup via retention';
  RAISE NOTICE '  • Instant dashboard analytics via continuous aggregates';
END $$;

