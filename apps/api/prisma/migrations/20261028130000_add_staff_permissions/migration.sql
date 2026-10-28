ALTER TABLE "identity"."user_profiles"
ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Keep current staff access intact. Administrators can narrow or expand these
-- grants from the Team screen after the migration is deployed.
UPDATE "identity"."user_profiles"
SET "permissions" = ARRAY[
  'HOME_VIEW',
  'ACTIVITY_VIEW',
  'TASKS_VIEW', 'TASKS_MANAGE',
  'RESEARCH_VIEW', 'RESEARCH_MANAGE',
  'CASES_VIEW', 'CASES_MANAGE',
  'CHAT_VIEW', 'CHAT_MANAGE'
]::TEXT[]
WHERE "role" = 'STAFF';
