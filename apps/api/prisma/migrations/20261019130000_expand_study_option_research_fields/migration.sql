ALTER TABLE "crm"."research_entries"
  ADD COLUMN "study_options" VARCHAR(500),
  ADD COLUMN "program_delivery" VARCHAR(500),
  ADD COLUMN "tuition_min_amount" DECIMAL(12,2),
  ADD COLUMN "tuition_max_amount" DECIMAL(12,2),
  ADD COLUMN "tuition_notes" TEXT,
  ADD COLUMN "application_fee_notes" TEXT;
