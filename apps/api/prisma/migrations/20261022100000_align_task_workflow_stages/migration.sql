CREATE TYPE "delivery"."TaskStatus_new" AS ENUM ('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'READY');

ALTER TABLE "delivery"."tasks"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "delivery"."TaskStatus_new"
    USING (
      CASE "status"::text
        WHEN 'DONE' THEN 'READY'
        WHEN 'BLOCKED' THEN 'TODO'
        ELSE "status"::text
      END
    )::"delivery"."TaskStatus_new";

ALTER TABLE "delivery"."tasks"
  ALTER COLUMN "status" SET DEFAULT 'TODO'::"delivery"."TaskStatus_new";

DROP TYPE "delivery"."TaskStatus";
ALTER TYPE "delivery"."TaskStatus_new" RENAME TO "TaskStatus";

CREATE TABLE "delivery"."task_comments" (
  "id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "author_id" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_comments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "task_comments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "delivery"."tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "task_comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "task_comments_task_id_created_at_idx" ON "delivery"."task_comments"("task_id", "created_at");
