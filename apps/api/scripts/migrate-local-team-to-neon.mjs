import "dotenv/config";
import { execFileSync } from "node:child_process";
import pg from "pg";

const destinationUrl = process.env.DATABASE_URL;
if (!destinationUrl) {
  throw new Error("Set DATABASE_URL to the Neon connection string in apps/api/.env.");
}

const localOutput = execFileSync(
  "docker",
  ["exec", "btf-postgres-local", "psql", "-U", "btf_dev", "-d", "btf_pm", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", "SELECT COALESCE(json_agg(row_to_json(source_row)), '[]'::json)::text FROM (SELECT * FROM identity.user_profiles) AS source_row"],
  { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
).trim();
const localUsers = localOutput ? JSON.parse(localOutput) : [];

function identifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

const client = new pg.Client({ connectionString: destinationUrl, connectionTimeoutMillis: 15_000 });
await client.connect();

try {
  await client.query("BEGIN");
  const { rows: targetUsers } = await client.query("SELECT id, email FROM identity.user_profiles");
  const byEmail = new Map(targetUsers.map((user) => [user.email.toLowerCase(), user]));
  const byId = new Map(targetUsers.map((user) => [user.id, user]));
  let inserted = 0;
  let matched = 0;

  for (const user of localUsers) {
    const existingById = byId.get(user.id);
    if (existingById && existingById.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new Error("A Neon user ID conflicts with a different local account; no data was committed.");
    }

    const existing = existingById ?? byEmail.get(user.email.toLowerCase());
    if (existing) {
      // Keep existing Neon credentials and profile unchanged; this only avoids duplicating an account.
      matched += 1;
      continue;
    }

    const keys = Object.keys(user);
    const columns = keys.map(identifier).join(", ");
    const placeholders = keys.map((_, index) => `$${index + 1}`).join(", ");
    await client.query(
      `INSERT INTO identity.user_profiles (${columns}) VALUES (${placeholders})`,
      keys.map((key) => user[key]),
    );
    inserted += 1;
  }

  await client.query("COMMIT");
  console.log(JSON.stringify({
    localTeamAccounts: localUsers.length,
    existingNeonAccountsMatched: matched,
    newTeamAccountsAdded: inserted,
    sessionsCopied: 0,
    existingNeonAccountsChanged: 0,
  }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
