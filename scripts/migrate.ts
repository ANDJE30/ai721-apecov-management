import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { sslFor } from "../src/db/ssl";
import { databaseUrlProblem, describeDatabaseUrl, explainDatabaseError, isTransientDatabaseError, normalizeDatabaseUrl } from "../src/db/url";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const HINT = "À corriger dans Render : service apecov-ux > Environment > DATABASE_URL (chaîne de connexion Neon, commençant par postgresql://), puis Manual Deploy.";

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

function fail(message: string): never {
  console.error(`[migrate] ÉCHEC : ${message}\n[migrate] ${HINT}`);
  process.exit(1);
}

async function main() {
  const url = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!url) {
    console.warn(
      process.env.RENDER
        ? `[migrate] ATTENTION : DATABASE_URL est vide. Le site démarrera en mode « mise en service » (page d'explication) jusqu'à ce que la base soit renseignée.\n[migrate] ${HINT}`
        : "[migrate] DATABASE_URL absent : migration ignorée.",
    );
    return;
  }
  const problem = databaseUrlProblem(url);
  if (problem) fail(problem);
  assertNonDestructive("./drizzle");
  console.log(`[migrate] Base : ${describeDatabaseUrl(url)}`);

  // Base en veille (Neon) ou en cours de création (Render, premier déploiement) : jusqu'à 6 essais, environ 45 s.
  for (let attempt = 1; ; attempt++) {
    const sql = postgres(url, { onnotice: () => {}, max: 1, prepare: false, connect_timeout: 20, ssl: sslFor(url) });
    try {
      await sql`select 1`;
      await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
      await sql.end();
      console.log("[migrate] Schéma à jour.");
      return;
    } catch (err) {
      await sql.end({ timeout: 1 }).catch(() => {});
      if (attempt < 6 && isTransientDatabaseError(err)) {
        console.warn(`[migrate] Essai ${attempt} : ${explainDatabaseError(err)} ; nouvel essai dans ${attempt * 3} s.`);
        await new Promise((r) => setTimeout(r, attempt * 3000));
        continue;
      }
      fail(`${explainDatabaseError(err)}.`);
    }
  }
}

main().catch((err) => fail(explainDatabaseError(err)));
