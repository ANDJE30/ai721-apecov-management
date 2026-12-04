import "server-only";
import { desc, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requestMeta } from "@/lib/request";
import { auditKey } from "@/lib/crypto";
import { GENESIS, sealEntry } from "@/lib/audit-chain";

type Actor = { id: string; displayName: string } | null;

/** Verrou applicatif qui sérialise l'écriture du journal pour garder une chaîne de sceaux continue. */
const AUDIT_LOCK = 7210721;

export async function audit(
  actor: Actor,
  action: string,
  entity?: string,
  entityId?: string | null,
  details?: Record<string, unknown>,
) {
  try {
    const { ip, userAgent } = await requestMeta();
    // Valeur telle que relue depuis jsonb (les undefined disparaissent).
    const stored = details === undefined ? null : (JSON.parse(JSON.stringify(details)) as Record<string, unknown>);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${AUDIT_LOCK})`);
      const [last] = await tx
        .select({ hash: auditLogs.chainHash })
        .from(auditLogs)
        .where(isNotNull(auditLogs.chainHash))
        .orderBy(desc(auditLogs.seq))
        .limit(1);
      const prevHash = last?.hash ?? GENESIS;
      const createdAt = new Date();
      const entry = {
        userId: actor?.id ?? null,
        userLabel: actor?.displayName ?? "anonyme",
        action,
        entity: entity ?? null,
        entityId: entityId ?? null,
        details: stored,
        ipAddress: ip.slice(0, 64),
        createdAt,
      };
      await tx.insert(auditLogs).values({
        ...entry,
        details: stored ?? undefined,
        userAgent,
        prevHash,
        chainHash: sealEntry(auditKey(), prevHash, entry),
      });
    });
  } catch (err) {
    console.error("[audit] écriture impossible", err);
  }
}
