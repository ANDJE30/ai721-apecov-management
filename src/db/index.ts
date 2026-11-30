import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant : configurez la base PostgreSQL.");
  return postgres(url, {
    max: process.env.VERCEL ? 5 : 10,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false, // compatible avec les pools PgBouncer (Neon, Supabase)
    ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : "require",
  });
}

const client = globalForDb.pgClient ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
export type DB = typeof db;
export { schema };
