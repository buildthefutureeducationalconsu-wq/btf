CREATE TABLE "delivery"."task_attachments" (
  "id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "created_by_id" UUID NOT NULL,
  "file_name" VARCHAR(255) NOT NULL,
  "file_size" INTEGER NOT NULL,
  "mime_type" VARCHAR(128) NOT NULL,
  "storage_path" VARCHAR(500) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_attachments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_attachments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "delivery"."tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_attachments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "task_attachments_task_id_created_at_idx" ON "delivery"."task_attachments"("task_id", "created_at");
