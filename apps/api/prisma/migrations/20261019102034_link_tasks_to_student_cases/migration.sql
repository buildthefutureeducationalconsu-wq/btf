-- AlterTable
ALTER TABLE "delivery"."tasks" ADD COLUMN     "student_case_id" UUID;

-- CreateIndex
CREATE INDEX "tasks_student_case_id_status_due_date_idx" ON "delivery"."tasks"("student_case_id", "status", "due_date");

-- AddForeignKey
ALTER TABLE "delivery"."tasks" ADD CONSTRAINT "tasks_student_case_id_fkey" FOREIGN KEY ("student_case_id") REFERENCES "crm"."student_cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;
