ALTER TABLE "identity"."user_profiles" ADD COLUMN "avatar_color" VARCHAR(32);
ALTER TABLE "identity"."user_profiles" ADD COLUMN "preferences" JSONB DEFAULT '{}'::jsonb;

CREATE TABLE "identity"."workspace_settings" (
  "key" VARCHAR(100) NOT NULL,
  "value" JSONB NOT NULL,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_settings_pkey" PRIMARY KEY ("key")
);
