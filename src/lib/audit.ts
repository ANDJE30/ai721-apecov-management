import "server-only";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requestMeta } from "@/lib/request";

type Actor = { id: string; displayName: string } | null;

export async function audit(
  actor: Actor,
  action: string,
  entity?: string,
  entityId?: string | null,
  details?: Record<string, unknown>,
) {
  try {
    const { ip, userAgent } = await requestMeta();
    await db.insert(auditLogs).values({
      userId: actor?.id ?? null,
      userLabel: actor?.displayName ?? "anonyme",
      action,
      entity,
      entityId: entityId ?? null,
      details,
      ipAddress: ip,
      userAgent,
    });
  } catch (err) {
    console.error("[audit] écriture impossible", err);
  }
}
