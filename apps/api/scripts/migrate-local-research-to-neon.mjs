import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";

const destinationUrl = process.env.DATABASE_URL;
if (!destinationUrl) {
  throw new Error("Set DATABASE_URL to the Neon connection string in apps/api/.env.");
}

function readLocalRows(sql) {
  const output = execFileSync(
    "docker",
    ["exec", "btf-postgres-local", "psql", "-U", "btf_dev", "-d", "btf_pm", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  ).trim();
  return output ? JSON.parse(output) : [];
}

function jsonRows(table, where = "TRUE") {
  return `SELECT COALESCE(json_agg(row_to_json(source_row)), '[]'::json)::text FROM (SELECT * FROM ${table} WHERE ${where}) AS source_row`;
}

function identifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

async function insertRow(client, schema, table, row) {
  const keys = Object.keys(row);
  const columns = keys.map(identifier).join(", ");
  const placeholders = keys.map((_, index) => `$${index + 1}`).join(", ");
  const values = keys.map((key) => row[key]);
  await client.query(`INSERT INTO ${identifier(schema)}.${identifier(table)} (${columns}) VALUES (${placeholders})`, values);
}

const researchEntries = readLocalRows(jsonRows("crm.research_entries"));
if (researchEntries.length === 0) {
  console.log("Local database has no research entries; nothing to migrate.");
  process.exit(0);
}

const researchIds = researchEntries.map((row) => `'${row.id.replaceAll("'", "''")}'`).join(",");
const organizations = readLocalRows(jsonRows(
  "crm.organizations",
  `id IN (SELECT organization_id FROM crm.research_entries WHERE organization_id IS NOT NULL)`,
));
const fundingOptions = readLocalRows(jsonRows(
  "crm.research_funding_options",
  `research_entry_id IN (${researchIds})`,
));
const userIds = [...new Set(researchEntries.flatMap((row) => [row.created_by_id, row.owner_id].filter(Boolean)))];
const userIdList = userIds.map((id) => `'${id.replaceAll("'", "''")}'`).join(",");
const researchers = readLocalRows(jsonRows("identity.user_profiles", `id IN (${userIdList})`));
console.log(`Read ${researchEntries.length} local research entries and ${fundingOptions.length} funding options.`);

const client = new pg.Client({ connectionString: destinationUrl, connectionTimeoutMillis: 15_000 });
await client.connect();

try {
  await client.query("BEGIN");
  const { rows: [targetState] } = await client.query(`
    SELECT
      (SELECT count(*)::int FROM crm.research_entries) AS research_count,
      (SELECT count(*)::int FROM crm.research_funding_options) AS funding_count
  `);
  if (targetState.research_count !== 0 || targetState.funding_count !== 0) {
    throw new Error("Neon already has research data; refusing to merge or overwrite it. Review the databases before retrying.");
  }

  const userIdMap = new Map();
  let insertedUsers = 0;
  for (const user of researchers) {
    const { rows: [byId] } = await client.query(
      "SELECT id, email FROM identity.user_profiles WHERE id = $1",
      [user.id],
    );
    if (byId && byId.email !== user.email) {
      throw new Error("A Neon user ID conflicts with a different local account; migration stopped without committing.");
    }

    const { rows: [byEmail] } = byId
      ? { rows: [byId] }
      : await client.query("SELECT id, email FROM identity.user_profiles WHERE lower(email) = lower($1)", [user.email]);
    if (byEmail) {
      userIdMap.set(user.id, byEmail.id);
      continue;
    }

    await insertRow(client, "identity", "user_profiles", user);
    userIdMap.set(user.id, user.id);
    insertedUsers += 1;
  }

  let insertedOrganizations = 0;
  for (const organization of organizations) {
    const { rows: [existing] } = await client.query(
      "SELECT name FROM crm.organizations WHERE id = $1",
      [organization.id],
    );
    if (existing) {
      if (existing.name !== organization.name) {
        throw new Error("An organization ID conflicts with different Neon data; migration stopped without committing.");
      }
      continue;
    }
    await insertRow(client, "crm", "organizations", organization);
    insertedOrganizations += 1;
  }

  for (const entry of researchEntries) {
    const creatorId = userIdMap.get(entry.created_by_id);
    const ownerId = entry.owner_id ? userIdMap.get(entry.owner_id) : null;
    if (!creatorId || (entry.owner_id && !ownerId)) {
      throw new Error("A research owner or creator account could not be mapped; migration stopped without committing.");
    }
    await insertRow(client, "crm", "research_entries", {
      ...entry,
      created_by_id: creatorId,
      owner_id: ownerId,
    });
  }

  for (const option of fundingOptions) {
    await insertRow(client, "crm", "research_funding_options", option);
  }

  await client.query("COMMIT");
  console.log(JSON.stringify({
    migratedResearchEntries: researchEntries.length,
    migratedFundingOptions: fundingOptions.length,
    migratedOrganizations: insertedOrganizations,
    migratedResearcherAccounts: insertedUsers,
    researcherAccountsMappedToExistingNeonUsers: researchers.length - insertedUsers,
    targetResearchEntriesBeforeMigration: targetState.research_count,
    overwrittenNeonRows: 0,
  }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
