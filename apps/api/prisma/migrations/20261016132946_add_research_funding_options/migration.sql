-- CreateEnum
CREATE TYPE "crm"."ResearchFundingType" AS ENUM ('SCHOLARSHIP', 'APPLICATION_FEE_WAIVER', 'TUITION_WAIVER', 'OTHER');

-- CreateTable
CREATE TABLE "crm"."research_funding_options" (
    "id" UUID NOT NULL,
    "research_entry_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "type" "crm"."ResearchFundingType" NOT NULL,
    "amount" DECIMAL(12,2),
    "currency" CHAR(3),
    "eligibility" TEXT,
    "deadline" DATE,
    "source_url" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "research_funding_options_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "research_funding_options_research_entry_id_type_idx" ON "crm"."research_funding_options"("research_entry_id", "type");

-- AddForeignKey
ALTER TABLE "crm"."research_funding_options" ADD CONSTRAINT "research_funding_options_research_entry_id_fkey" FOREIGN KEY ("research_entry_id") REFERENCES "crm"."research_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
