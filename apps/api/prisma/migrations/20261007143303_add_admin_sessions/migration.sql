-- CreateEnum
CREATE TYPE "identity"."UserRole" AS ENUM ('ADMIN', 'STAFF');

-- AlterTable
ALTER TABLE "identity"."user_profiles" ADD COLUMN     "password_hash" VARCHAR(255),
ADD COLUMN     "role" "identity"."UserRole" NOT NULL DEFAULT 'STAFF';

-- CreateTable
CREATE TABLE "identity"."admin_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_sessions_token_hash_key" ON "identity"."admin_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "admin_sessions_user_id_expires_at_idx" ON "identity"."admin_sessions"("user_id", "expires_at");

-- CreateIndex
CREATE INDEX "admin_sessions_expires_at_idx" ON "identity"."admin_sessions"("expires_at");

-- AddForeignKey
ALTER TABLE "identity"."admin_sessions" ADD CONSTRAINT "admin_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "identity"."user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
