-- Add one shared Google Calendar connection and event sync metadata.
CREATE TYPE "connect"."CalendarSyncStatus" AS ENUM ('NOT_CONNECTED', 'SYNCED', 'ERROR');

ALTER TABLE "connect"."events"
  ADD COLUMN "google_event_id" VARCHAR(256),
  ADD COLUMN "google_calendar_id" VARCHAR(320),
  ADD COLUMN "calendar_sync_status" "connect"."CalendarSyncStatus" NOT NULL DEFAULT 'NOT_CONNECTED',
  ADD COLUMN "calendar_sync_error" VARCHAR(500),
  ADD COLUMN "calendar_synced_at" TIMESTAMPTZ(6);

CREATE TABLE "connect"."google_calendar_connections" (
  "id" VARCHAR(32) NOT NULL DEFAULT 'primary',
  "calendar_id" VARCHAR(320) NOT NULL DEFAULT 'primary',
  "refresh_token_encrypted" TEXT,
  "oauth_state_hash" CHAR(64),
  "oauth_state_expires_at" TIMESTAMPTZ(6),
  "connected_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "google_calendar_connections_pkey" PRIMARY KEY ("id")
);
