import { sql } from "drizzle-orm";
import { db } from "@/db";
import { setupMode } from "@/lib/setup-mode";

export const dynamic = "force-dynamic";

/**
 * Contrôle de santé pour Render (healthCheckPath).
 * Sans paramètre : vérifie seulement que l'application répond (n'interroge pas la base,
 * pour ne pas tenir éveillée une base Neon gratuite). Avec ?base=1 : teste aussi PostgreSQL.
 */
export async function GET(req: Request) {
  const checkDb = new URL(req.url).searchParams.get("base") === "1";
  const headers = { "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8" };
  if (!checkDb) return new Response(JSON.stringify({ statut: setupMode() ? "mise-en-service" : "ok" }), { headers });
  if (setupMode()) return new Response(JSON.stringify({ statut: "mise-en-service", base: "non configurée" }), { status: 503, headers });
  try {
    const started = Date.now();
    await db.execute(sql`select 1`);
    return new Response(JSON.stringify({ statut: "ok", base: "ok", latenceMs: Date.now() - started }), { headers });
  } catch {
    return new Response(JSON.stringify({ statut: "degrade", base: "injoignable" }), { status: 503, headers });
  }
}
