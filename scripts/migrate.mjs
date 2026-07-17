// Applies every supabase/migrations/*.sql (in filename order) to the database
// pointed at by SUPABASE_DB_URL, tracking what's applied so re-runs are safe.
//
//   npm run db:migrate
//
// This is how schema changes get applied directly — no SQL-editor copy-paste.
// Each file runs in its own transaction: a failure rolls that file back and
// stops, so the database is never left half-migrated.
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const DB_URL = process.env.SUPABASE_DB_URL;
if (!DB_URL) {
  console.error(
    "\n  SUPABASE_DB_URL is not set.\n" +
      "  Add the Session pooler connection string to .env.local:\n\n" +
      "    SUPABASE_DB_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres\n\n" +
      "  Supabase dashboard -> Project Settings -> Database -> Connection string -> Session pooler.\n",
  );
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, "..", "supabase", "migrations");

const client = new pg.Client({
  connectionString: DB_URL,
  ssl: { rejectUnauthorized: false }, // Supabase requires SSL
});

await client.connect();
try {
  await client.query(
    `create table if not exists public._migrations (
       version    text primary key,
       name       text not null,
       applied_at timestamptz not null default now()
     );`,
  );

  const { rows } = await client.query("select version from public._migrations");
  const applied = new Set(rows.map((r) => r.version));

  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  let count = 0;
  for (const file of files) {
    const version = file.replace(/\.sql$/, "");
    if (applied.has(version)) {
      console.log(`skip   ${file}`);
      continue;
    }
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    process.stdout.write(`apply  ${file} ... `);
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query(
        "insert into public._migrations (version, name) values ($1, $2)",
        [version, file],
      );
      await client.query("commit");
      count++;
      console.log("ok");
    } catch (err) {
      await client.query("rollback");
      console.log("failed");
      console.error(`\n  ${file}:\n  ${err.message}\n`);
      process.exit(1);
    }
  }
  console.log(
    `\nDone. Applied ${count} new migration(s); ${applied.size + count} total.`,
  );
} finally {
  await client.end();
}
