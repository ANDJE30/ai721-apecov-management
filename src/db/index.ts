import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { sslFor } from "./ssl";
import { databaseUrlProblem, normalizeDatabaseUrl } from "./url";

const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

function createClient() {
  const url = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!url) throw new Error("DATABASE_URL manquant : configurez la base PostgreSQL.");
  const problem = databaseUrlProblem(url);
  if (problem) throw new Error(problem);
  return postgres(url, {
    max: Number(process.env.DB_POOL_MAX ?? 5),
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false, // compatible avec les pools PgBouncer (Neon, Supabase)
    ssl: sslFor(url),
  });
}

const client = globalForDb.pgClient ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
export type DB = typeof db;
export { schema };
