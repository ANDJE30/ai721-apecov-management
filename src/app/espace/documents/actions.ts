"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { runAction, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { checkUpload } from "@/lib/files";

const schema = z.object({
  title: zs.text(190),
  category: z.enum(["STATUTS", "REGLEMENT", "PROCES_VERBAL", "RAPPORT_CAC", "RAPPORT_FINANCIER", "CORRESPONDANCE", "JUSTIFICATIF", "AUTRE"]),
  description: zs.optText(500),
  visibility: z.enum(["PUBLIC", "MEMBRES", "BUREAU"]),
});

export async function uploadDocumentAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(schema, form, async (d) => {
    const user = await assertPermission("documents:write");
    const file = await checkUpload(form.get("file") as File | null, { required: true });
    if (typeof file === "string" || !file) return { ok: false, message: (file as string) ?? "Fichier requis.", errors: { file: [(file as string) ?? "Fichier requis."] } };
    const [doc] = await db.insert(documents).values({ ...d, ...file, uploadedById: user.id }).returning({ id: documents.id });
    await audit(user, "document.upload", "document", doc.id, { title: d.title, sha256: file.sha256 });
    revalidatePath("/espace/documents");
    return { ok: true, message: "Document archivé." };
  });
}

export async function deleteDocumentAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("documents:write");
    const [d] = await db.delete(documents).where(eq(documents.id, id)).returning({ title: documents.title, sha256: documents.sha256 });
    await audit(user, "document.delete", "document", id, d);
    revalidatePath("/espace/documents");
    return { ok: true };
  });
}
