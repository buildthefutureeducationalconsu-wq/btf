-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "connect";

-- CreateEnum
CREATE TYPE "connect"."CardStatus" AS ENUM ('ACTIVE', 'DISABLED', 'LOST', 'REPLACED');

-- CreateEnum
CREATE TYPE "connect"."TrackingSource" AS ENUM ('NFC', 'QR', 'BANNER_QR', 'HANDOUT_QR', 'OTHER');

-- CreateEnum
CREATE TYPE "connect"."ConnectEventStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "connect"."InteractionType" AS ENUM ('LINK_OPEN', 'PROFILE_VIEW', 'CONTACT_DOWNLOAD', 'WHATSAPP_CLICK', 'CALL_CLICK', 'EMAIL_CLICK', 'BOOKING_CLICK', 'LEAD_SUBMITTED');

-- CreateEnum
CREATE TYPE "connect"."LeadInterest" AS ENUM ('STUDY_ABROAD', 'TEACHER_TRAINING', 'SCHOOL_CONSULTING', 'EDTECH', 'CAREER_GUIDANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "connect"."LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'BOOKED', 'CONVERTED', 'CLOSED');

-- CreateTable
CREATE TABLE "connect"."staff_profiles" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "job_title" VARCHAR(160) NOT NULL,
    "bio" VARCHAR(800),
    "photo_url" VARCHAR(1000),
    "email" VARCHAR(320),
    "phone" VARCHAR(40),
    "whatsapp" VARCHAR(40),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "staff_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connect"."smart_cards" (
    "id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "serial_number" VARCHAR(100),
    "status" "connect"."CardStatus" NOT NULL DEFAULT 'ACTIVE',
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "disabled_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "smart_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connect"."events" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" VARCHAR(1000),
    "location" VARCHAR(300),
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6),
    "status" "connect"."ConnectEventStatus" NOT NULL DEFAULT 'PLANNED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connect"."event_staff" (
    "event_id" UUID NOT NULL,
    "staff_profile_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_staff_pkey" PRIMARY KEY ("event_id","staff_profile_id")
);

-- CreateTable
CREATE TABLE "connect"."tracking_links" (
    "id" UUID NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "source" "connect"."TrackingSource" NOT NULL,
    "staff_profile_id" UUID,
    "card_id" UUID,
    "event_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tracking_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connect"."interaction_events" (
    "id" UUID NOT NULL,
    "type" "connect"."InteractionType" NOT NULL,
    "staff_profile_id" UUID,
    "tracking_link_id" UUID,
    "event_id" UUID,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interaction_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "connect"."leads" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "email" VARCHAR(320),
    "phone" VARCHAR(40),
    "interest" "connect"."LeadInterest" NOT NULL,
    "message" VARCHAR(1000),
    "status" "connect"."LeadStatus" NOT NULL DEFAULT 'NEW',
    "staff_profile_id" UUID,
    "tracking_link_id" UUID,
    "event_id" UUID,
    "consent_at" TIMESTAMPTZ(6) NOT NULL,
    "privacy_notice_version" VARCHAR(40) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_profiles_slug_key" ON "connect"."staff_profiles"("slug");

-- CreateIndex
CREATE INDEX "staff_profiles_is_active_full_name_idx" ON "connect"."staff_profiles"("is_active", "full_name");

-- CreateIndex
CREATE UNIQUE INDEX "smart_cards_serial_number_key" ON "connect"."smart_cards"("serial_number");

-- CreateIndex
CREATE INDEX "smart_cards_staff_profile_id_status_idx" ON "connect"."smart_cards"("staff_profile_id", "status");

-- CreateIndex
CREATE INDEX "events_status_starts_at_idx" ON "connect"."events"("status", "starts_at");

-- CreateIndex
CREATE INDEX "event_staff_staff_profile_id_assigned_at_idx" ON "connect"."event_staff"("staff_profile_id", "assigned_at");

-- CreateIndex
CREATE UNIQUE INDEX "tracking_links_token_key" ON "connect"."tracking_links"("token");

-- CreateIndex
CREATE INDEX "tracking_links_staff_profile_id_source_idx" ON "connect"."tracking_links"("staff_profile_id", "source");

-- CreateIndex
CREATE INDEX "tracking_links_card_id_source_idx" ON "connect"."tracking_links"("card_id", "source");

-- CreateIndex
CREATE INDEX "tracking_links_event_id_source_idx" ON "connect"."tracking_links"("event_id", "source");

-- CreateIndex
CREATE INDEX "interaction_events_occurred_at_idx" ON "connect"."interaction_events"("occurred_at");

-- CreateIndex
CREATE INDEX "interaction_events_staff_profile_id_occurred_at_idx" ON "connect"."interaction_events"("staff_profile_id", "occurred_at");

-- CreateIndex
CREATE INDEX "interaction_events_event_id_occurred_at_idx" ON "connect"."interaction_events"("event_id", "occurred_at");

-- CreateIndex
CREATE INDEX "interaction_events_tracking_link_id_occurred_at_idx" ON "connect"."interaction_events"("tracking_link_id", "occurred_at");

-- CreateIndex
CREATE INDEX "leads_status_created_at_idx" ON "connect"."leads"("status", "created_at");

-- CreateIndex
CREATE INDEX "leads_staff_profile_id_created_at_idx" ON "connect"."leads"("staff_profile_id", "created_at");

-- CreateIndex
CREATE INDEX "leads_event_id_created_at_idx" ON "connect"."leads"("event_id", "created_at");

-- AddForeignKey
ALTER TABLE "connect"."smart_cards" ADD CONSTRAINT "smart_cards_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "connect"."staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."event_staff" ADD CONSTRAINT "event_staff_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "connect"."events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."event_staff" ADD CONSTRAINT "event_staff_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "connect"."staff_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."tracking_links" ADD CONSTRAINT "tracking_links_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "connect"."staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."tracking_links" ADD CONSTRAINT "tracking_links_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "connect"."smart_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."tracking_links" ADD CONSTRAINT "tracking_links_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "connect"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."interaction_events" ADD CONSTRAINT "interaction_events_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "connect"."staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."interaction_events" ADD CONSTRAINT "interaction_events_tracking_link_id_fkey" FOREIGN KEY ("tracking_link_id") REFERENCES "connect"."tracking_links"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."interaction_events" ADD CONSTRAINT "interaction_events_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "connect"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."leads" ADD CONSTRAINT "leads_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "connect"."staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."leads" ADD CONSTRAINT "leads_tracking_link_id_fkey" FOREIGN KEY ("tracking_link_id") REFERENCES "connect"."tracking_links"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "connect"."leads" ADD CONSTRAINT "leads_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "connect"."events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
