"use server";

import { revalidatePath } from "next/cache";
import { eq, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { legalArticles } from "@/db/schema";
import { runAction, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";

const schema = z.object({
  id: zs.optUuid(),
  doc: z.enum(["STATUTS", "REGLEMENT"]),
  section: zs.optText(255),
  number: zs.text(20),
  heading: zs.optText(255),
  body: zs.text(20000, 3),
  isComplete: zs.bool(),
  sortOrder: z.union([z.literal(""), z.coerce.number().int().min(0).max(100000)]).optional(),
});

export async function saveArticleAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(schema, form, async ({ id, sortOrder, ...d }) => {
    const user = await assertPermission("content:write");
    if (id) {
      const [before] = await db.select().from(legalArticles).where(eq(legalArticles.id, id));
      await db.update(legalArticles).set({ ...d, ...(sortOrder !== "" && sortOrder !== undefined ? { sortOrder } : {}), updatedById: user.id }).where(eq(legalArticles.id, id));
      await audit(user, "legal.update", "legal_article", id, { number: d.number, previousLength: before?.body.length, newLength: d.body.length });
    } else {
      const [{ m }] = await db.select({ m: max(legalArticles.sortOrder) }).from(legalArticles).where(eq(legalArticles.doc, d.doc));
      await db.insert(legalArticles).values({ ...d, sortOrder: sortOrder !== "" && sortOrder !== undefined ? sortOrder : (m ?? 0) + 10, updatedById: user.id });
      await audit(user, "legal.create", "legal_article", null, { number: d.number });
    }
    revalidatePath("/statuts");
    revalidatePath("/reglement-interieur");
    revalidatePath("/espace/textes");
    return { ok: true, message: "Article enregistré et publié sur la vitrine." };
  });
}
