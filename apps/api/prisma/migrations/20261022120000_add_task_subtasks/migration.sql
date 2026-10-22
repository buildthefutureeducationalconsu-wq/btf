CREATE TABLE "delivery"."task_subtasks" (
  "id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "title" VARCHAR(240) NOT NULL,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "position" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "task_subtasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_subtasks_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "delivery"."tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "task_subtasks_task_id_position_idx" ON "delivery"."task_subtasks"("task_id", "position");
