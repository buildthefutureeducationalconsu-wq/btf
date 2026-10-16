-- CreateEnum
CREATE TYPE "crm"."ResearchStatus" AS ENUM ('TO_VERIFY', 'VERIFIED', 'NEEDS_UPDATE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "crm"."research_entries" (
    "id" UUID NOT NULL,
    "service_type" "crm"."CrmServiceType" NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "institution_name" VARCHAR(200),
    "organization_id" UUID,
    "country_code" CHAR(2),
    "subject_area" VARCHAR(160),
    "degree_level" VARCHAR(100),
    "intake" VARCHAR(120),
    "tuition_amount" DECIMAL(12,2),
    "tuition_currency" CHAR(3),
    "application_fee_amount" DECIMAL(12,2),
    "application_fee_currency" CHAR(3),
    "admission_requirements" TEXT,
    "funding_notes" TEXT,
    "notes" TEXT,
    "source_url" VARCHAR(1000),
    "status" "crm"."ResearchStatus" NOT NULL DEFAULT 'TO_VERIFY',
    "verified_at" TIMESTAMPTZ(6),
    "owner_id" UUID,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "research_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "research_entries_service_type_status_updated_at_idx" ON "crm"."research_entries"("service_type", "status", "updated_at");

-- CreateIndex
CREATE INDEX "research_entries_country_code_subject_area_idx" ON "crm"."research_entries"("country_code", "subject_area");

-- CreateIndex
CREATE INDEX "research_entries_organization_id_idx" ON "crm"."research_entries"("organization_id");

-- CreateIndex
CREATE INDEX "research_entries_owner_id_status_idx" ON "crm"."research_entries"("owner_id", "status");

-- AddForeignKey
ALTER TABLE "crm"."research_entries" ADD CONSTRAINT "research_entries_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "crm"."organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm"."research_entries" ADD CONSTRAINT "research_entries_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "identity"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm"."research_entries" ADD CONSTRAINT "research_entries_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
