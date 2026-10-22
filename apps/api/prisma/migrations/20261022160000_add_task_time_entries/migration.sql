CREATE TABLE "delivery"."task_time_entries" (
  "id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "duration_minutes" INTEGER NOT NULL,
  "description" VARCHAR(280),
  "started_at" TIMESTAMPTZ(6),
  "ended_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_time_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_time_entries_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "delivery"."tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_time_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "task_time_entries_task_id_created_at_idx" ON "delivery"."task_time_entries"("task_id", "created_at");
