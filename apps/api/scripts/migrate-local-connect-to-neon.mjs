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

function jsonRows(table) {
  return `SELECT COALESCE(json_agg(row_to_json(source_row)), '[]'::json)::text FROM (SELECT * FROM ${table}) AS source_row`;
}

function identifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

async function insertRow(client, table, row) {
  const keys = Object.keys(row);
  const columns = keys.map(identifier).join(", ");
  const placeholders = keys.map((_, index) => `$${index + 1}`).join(", ");
  await client.query(
    `INSERT INTO connect.${identifier(table)} (${columns}) VALUES (${placeholders})`,
    keys.map((key) => row[key]),
  );
}

// Insert in foreign-key order; the transaction is rolled back in full on any conflict.
const tables = [
  "staff_profiles",
  "events",
  "smart_cards",
  "google_calendar_connections",
  "event_staff",
  "tracking_links",
  "interaction_events",
  "leads",
];
const localData = new Map(tables.map((table) => [table, readLocalRows(jsonRows(`connect.${table}`))]));
console.log(JSON.stringify(Object.fromEntries([...localData].map(([table, rows]) => [table, rows.length]))));

const client = new pg.Client({ connectionString: destinationUrl, connectionTimeoutMillis: 15_000 });
await client.connect();

try {
  await client.query("BEGIN");
  const { rows: [state] } = await client.query(`
    SELECT
      (SELECT count(*)::int FROM connect.staff_profiles) AS staff_profiles,
      (SELECT count(*)::int FROM connect.smart_cards) AS smart_cards,
      (SELECT count(*)::int FROM connect.tracking_links) AS tracking_links,
      (SELECT count(*)::int FROM connect.interaction_events) AS interaction_events,
      (SELECT count(*)::int FROM connect.leads) AS leads,
      (SELECT count(*)::int FROM connect.events) AS events,
      (SELECT count(*)::int FROM connect.event_staff) AS event_staff,
      (SELECT count(*)::int FROM connect.google_calendar_connections) AS google_calendar_connections
  `);
  if (Object.values(state).some((count) => count !== 0)) {
    throw new Error("Neon already contains Connect data; refusing to merge or overwrite it.");
  }

  for (const table of tables) {
    for (const row of localData.get(table)) {
      await insertRow(client, table, row);
    }
  }

  await client.query("COMMIT");
  console.log(JSON.stringify({
    migrated: Object.fromEntries([...localData].map(([table, rows]) => [table, rows.length])),
    overwrittenNeonRows: 0,
    calendarTokenCopiedEncrypted: localData.get("google_calendar_connections").some((row) => row.refresh_token_encrypted),
  }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
