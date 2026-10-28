-- AlterTable
ALTER TABLE "crm"."student_cases" ADD COLUMN "last_milestone_alert_sent_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "delivery"."tasks" ADD COLUMN "last_deadline_alert_sent_at" TIMESTAMPTZ(6);
