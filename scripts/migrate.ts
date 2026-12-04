import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { sslFor } from "../src/db/ssl";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Garde-fou de conservation des données : une migration qui supprime une table, une colonne
 * ou des lignes n'est appliquée que si ALLOW_DESTRUCTIVE_MIGRATION=true est défini.
 */
function assertNonDestructive(folder: string) {
  if (process.env.ALLOW_DESTRUCTIVE_MIGRATION === "true") return;
  const destructive = /\b(DROP\s+(TABLE|COLUMN|SCHEMA|TYPE)|TRUNCATE|DELETE\s+FROM)\b/i;
  for (const f of readdirSync(folder).filter((x) => x.endsWith(".sql"))) {
    if (destructive.test(readFileSync(join(folder, f), "utf8"))) {
      throw new Error(`Migration ${f} destructive : relancer avec ALLOW_DESTRUCTIVE_MIGRATION=true après sauvegarde de la base.`);
    }
  }
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn("[migrate] DATABASE_URL absent : migration ignorée.");
    return;
  }
  const sql = postgres(url, {
    onnotice: () => {},
    max: 1,
    prepare: false,
    ssl: sslFor(url),
  });
  assertNonDestructive("./drizzle");
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  await sql.end();
  console.log("[migrate] Schéma à jour.");
}

main().catch((err) => {
  console.error("[migrate] Échec :", err);
  process.exit(1);
});
