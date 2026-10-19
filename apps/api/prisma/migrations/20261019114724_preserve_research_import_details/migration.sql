-- AlterTable
ALTER TABLE "crm"."research_entries" ADD COLUMN     "application_deadlines" VARCHAR(1000),
ADD COLUMN     "other_fees" TEXT,
ADD COLUMN     "program_duration" VARCHAR(120),
ADD COLUMN     "tuition_basis" VARCHAR(100);
