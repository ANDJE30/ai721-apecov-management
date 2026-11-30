import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { sslFor } from "../src/db/ssl";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn("[migrate] DATABASE_URL absent : migration ignorée.");
    return;
  }
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    ssl: sslFor(url),
  });
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  await sql.end();
  console.log("[migrate] Schéma à jour.");
}

main().catch((err) => {
  console.error("[migrate] Échec :", err);
  process.exit(1);
});
