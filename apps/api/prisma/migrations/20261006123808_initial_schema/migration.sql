-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "crm";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "delivery";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "identity";

-- CreateEnum
CREATE TYPE "crm"."OrganizationType" AS ENUM ('SCHOOL', 'UNIVERSITY', 'EDUCATION_PROVIDER', 'PARTNER', 'OTHER');

-- CreateEnum
CREATE TYPE "crm"."OpportunityStage" AS ENUM ('NEW', 'QUALIFYING', 'PROPOSAL', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "delivery"."ServiceType" AS ENUM ('EDUCATIONAL_CONSULTANCY', 'EDTECH', 'TEACHER_TRAINING', 'CURRICULUM_SUPPORT', 'STUDENT_SUPPORT', 'STUDY_ABROAD', 'OTHER');

-- CreateEnum
CREATE TYPE "crm"."CrmServiceType" AS ENUM ('EDUCATIONAL_CONSULTANCY', 'EDTECH', 'TEACHER_TRAINING', 'CURRICULUM_SUPPORT', 'STUDENT_SUPPORT', 'STUDY_ABROAD', 'OTHER');

-- CreateEnum
CREATE TYPE "delivery"."ProjectStatus" AS ENUM ('PLANNED', 'ACTIVE', 'BLOCKED', 'AT_RISK', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "delivery"."TaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "delivery"."TaskPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateTable
CREATE TABLE "identity"."user_profiles" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "display_name" VARCHAR(160) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm"."organizations" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "crm"."OrganizationType" NOT NULL,
    "country_code" CHAR(2) NOT NULL DEFAULT 'GH',
    "website" VARCHAR(500),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm"."contacts" (
    "id" UUID NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(320),
    "phone" VARCHAR(40),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm"."organization_contacts" (
    "organization_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "job_title" VARCHAR(160),
    "is_primary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "organization_contacts_pkey" PRIMARY KEY ("organization_id","contact_id")
);

-- CreateTable
CREATE TABLE "crm"."opportunities" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "service_type" "crm"."CrmServiceType" NOT NULL,
    "stage" "crm"."OpportunityStage" NOT NULL DEFAULT 'NEW',
    "next_action" VARCHAR(500),
    "target_close_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery"."projects" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "service_type" "delivery"."ServiceType" NOT NULL,
    "description" TEXT,
    "status" "delivery"."ProjectStatus" NOT NULL DEFAULT 'PLANNED',
    "start_date" DATE,
    "due_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery"."tasks" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "description" TEXT,
    "status" "delivery"."TaskStatus" NOT NULL DEFAULT 'TODO',
    "priority" "delivery"."TaskPriority" NOT NULL DEFAULT 'NORMAL',
    "due_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery"."task_assignees" (
    "task_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_assignees_pkey" PRIMARY KEY ("task_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_email_key" ON "identity"."user_profiles"("email");

-- CreateIndex
CREATE INDEX "organizations_name_idx" ON "crm"."organizations"("name");

-- CreateIndex
CREATE INDEX "contacts_email_idx" ON "crm"."contacts"("email");

-- CreateIndex
CREATE INDEX "opportunities_stage_target_close_date_idx" ON "crm"."opportunities"("stage", "target_close_date");

-- CreateIndex
CREATE INDEX "opportunities_organization_id_idx" ON "crm"."opportunities"("organization_id");

-- CreateIndex
CREATE INDEX "projects_organization_id_status_idx" ON "delivery"."projects"("organization_id", "status");

-- CreateIndex
CREATE INDEX "projects_owner_id_status_idx" ON "delivery"."projects"("owner_id", "status");

-- CreateIndex
CREATE INDEX "tasks_project_id_status_due_date_idx" ON "delivery"."tasks"("project_id", "status", "due_date");

-- CreateIndex
CREATE INDEX "task_assignees_user_id_assigned_at_idx" ON "delivery"."task_assignees"("user_id", "assigned_at");

-- AddForeignKey
ALTER TABLE "crm"."organization_contacts" ADD CONSTRAINT "organization_contacts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "crm"."organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm"."organization_contacts" ADD CONSTRAINT "organization_contacts_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "crm"."contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm"."opportunities" ADD CONSTRAINT "opportunities_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "crm"."organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery"."projects" ADD CONSTRAINT "projects_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "crm"."organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery"."projects" ADD CONSTRAINT "projects_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery"."tasks" ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "delivery"."projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery"."tasks" ADD CONSTRAINT "tasks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "identity"."user_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery"."task_assignees" ADD CONSTRAINT "task_assignees_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "delivery"."tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery"."task_assignees" ADD CONSTRAINT "task_assignees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "identity"."user_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
