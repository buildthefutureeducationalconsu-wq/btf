CREATE TABLE "delivery"."chat_channels" (
  "id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "topic" VARCHAR(255),
  "is_direct" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_channels_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "delivery"."chat_members" (
  "id" UUID NOT NULL,
  "channel_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "last_read_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_members_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chat_members_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "delivery"."chat_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "chat_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "identity"."user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "chat_members_channel_id_user_id_key" ON "delivery"."chat_members"("channel_id", "user_id");

CREATE TABLE "delivery"."chat_messages" (
  "id" UUID NOT NULL,
  "channel_id" UUID NOT NULL,
  "sender_id" UUID NOT NULL,
  "content" TEXT NOT NULL,
  "reactions" JSONB DEFAULT '[]'::jsonb,
  "pinned" BOOLEAN NOT NULL DEFAULT false,
  "linked_task_id" UUID,
  "linked_case_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chat_messages_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "delivery"."chat_channels"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "chat_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "chat_messages_linked_task_id_fkey" FOREIGN KEY ("linked_task_id") REFERENCES "delivery"."tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "chat_messages_linked_case_id_fkey" FOREIGN KEY ("linked_case_id") REFERENCES "crm"."student_cases"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "chat_messages_channel_id_created_at_idx" ON "delivery"."chat_messages"("channel_id", "created_at");
