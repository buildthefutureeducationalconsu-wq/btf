-- CreateEnum
CREATE TYPE "crm"."StudentCaseStage" AS ENUM ('ENQUIRY', 'ASSESSMENT', 'RESEARCH', 'APPLICATION', 'OFFER', 'VISA', 'ENROLLED', 'CLOSED');

-- CreateEnum
CREATE TYPE "crm"."CaseProgramStatus" AS ENUM ('SHORTLISTED', 'PREPARING', 'SUBMITTED', 'WAITING', 'OFFER_RECEIVED', 'DECLINED', 'WITHDRAWN', 'ENROLLED');

-- CreateTable
CREATE TABLE "crm"."student_cases" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "email" VARCHAR(320),
    "phone" VARCHAR(40),
    "service_type" "crm"."CrmServiceType" NOT NULL,
    "stage" "crm"."StudentCaseStage" NOT NULL DEFAULT 'ENQUIRY',
    "destination_country" CHAR(2),
    "subject_area" VARCHAR(160),
    "study_level" VARCHAR(100),
    "target_intake" VARCHAR(120),
    "budget_amount" DECIMAL(12,2),
    "budget_currency" CHAR(3),
    "notes" TEXT,
    "owner_id" UUID,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm"."case_programs" (
    "id" UUID NOT NULL,
    "student_case_id" UUID NOT NULL,
    "research_entry_id" UUID NOT NULL,
    "status" "crm"."CaseProgramStatus" NOT NULL DEFAULT 'SHORTLISTED',
    "application_deadline" DATE,
    "submitted_at" DATE,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "case_programs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "student_cases_service_type_stage_updated_at_idx" ON "crm"."student_cases"("service_type", "stage", "updated_at");

-- CreateIndex
CREATE INDEX "student_cases_owner_id_stage_idx" ON "crm"."student_cases"("owner_id", "stage");

-- CreateIndex
CREATE INDEX "student_cases_destination_country_target_intake_idx" ON "crm"."student_cases"("destination_country", "target_intake");

-- CreateIndex
CREATE INDEX "case_programs_student_case_id_status_application_deadline_idx" ON "crm"."case_programs"("student_case_id", "status", "application_deadline");

-- CreateIndex
CREATE INDEX "case_programs_research_entry_id_idx" ON "crm"."case_programs"("research_entry_id");

-- CreateIndex
CREATE UNIQUE INDEX "case_programs_student_case_id_research_entry_id_key" ON "crm"."case_programs"("student_case_id", "research_entry_id");

-- AddForeignKey
ALTER TABLE "crm"."student_cases" ADD CONSTRAINT "student_cases_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "identity"."user_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm"."student_cases" ADD CONSTRAINT "student_cases_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm"."case_programs" ADD CONSTRAINT "case_programs_student_case_id_fkey" FOREIGN KEY ("student_case_id") REFERENCES "crm"."student_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm"."case_programs" ADD CONSTRAINT "case_programs_research_entry_id_fkey" FOREIGN KEY ("research_entry_id") REFERENCES "crm"."research_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
