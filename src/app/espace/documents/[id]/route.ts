import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { audit } from "@/lib/audit";
import { contentDisposition } from "@/lib/security-policy";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non authentifié", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Introuvable", { status: 404 });
  const [doc] = await db.select().from(documents).where(eq(documents.id, id));
  if (!doc || (doc.visibility === "BUREAU" && !can(user.role, "documents:bureau"))) return new Response("Introuvable", { status: 404 });
  await audit(user, "document.download", "document", id);
  return new Response(new Uint8Array(doc.data), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": contentDisposition(doc.mimeType === "application/pdf" ? "inline" : "attachment", doc.fileName),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
