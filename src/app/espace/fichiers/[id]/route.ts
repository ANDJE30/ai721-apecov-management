import { eq } from "drizzle-orm";
import { db } from "@/db";
import { assistanceRequests, attachments, payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";

/** Téléchargement sécurisé d'une pièce jointe : contrôle d'accès selon l'objet propriétaire. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non authentifié", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Introuvable", { status: 404 });
  const [file] = await db.select().from(attachments).where(eq(attachments.id, id));
  if (!file) return new Response("Introuvable", { status: 404 });
  let allowed = false;
  if (file.ownerType === "payment") {
    const [p] = await db.select({ memberId: payments.memberId }).from(payments).where(eq(payments.id, file.ownerId));
    allowed = can(user.role, "dues:read") || (!!p && p.memberId === user.memberId);
  } else if (file.ownerType === "assistance") {
    const [a] = await db.select({ memberId: assistanceRequests.memberId }).from(assistanceRequests).where(eq(assistanceRequests.id, file.ownerId));
    allowed = can(user.role, "assistance:read") || (!!a && a.memberId === user.memberId);
  } else {
    allowed = can(user.role, "bureau:access");
  }
  if (!allowed) return new Response("Accès refusé", { status: 403 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `attachment; filename="${file.fileName}"`,
      "Content-Length": String(file.size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
