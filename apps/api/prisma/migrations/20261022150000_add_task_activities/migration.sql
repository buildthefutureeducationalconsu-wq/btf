CREATE TABLE "delivery"."task_activities" (
  "id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "action" VARCHAR(64) NOT NULL,
  "details" VARCHAR(500) NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_activities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_activities_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "delivery"."tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_activities_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "task_activities_task_id_created_at_idx" ON "delivery"."task_activities"("task_id", "created_at");
