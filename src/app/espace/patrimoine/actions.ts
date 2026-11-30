"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assets } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";

const schema = z.object({
  id: zs.optUuid(),
  code: zs.text(30),
  name: zs.text(190),
  category: zs.text(80),
  quantity: z.coerce.number().int().min(0).max(100000),
  acquisitionDate: zs.optDate(),
  value: zs.optAmount(),
  condition: z.enum(["NEUF", "BON", "MOYEN", "MAUVAIS", "HORS_SERVICE"]),
  location: zs.optText(190),
  custodian: zs.optText(190),
  notes: zs.optText(500),
});

export async function saveAssetAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(schema, form, async ({ id, ...d }) => {
    const user = await assertPermission("assets:write");
    const [dup] = await db.select({ id: assets.id }).from(assets).where(eq(assets.code, d.code));
    if (dup && dup.id !== id) throw new UserError("Ce code d'inventaire existe déjà.");
    if (id) await db.update(assets).set(d).where(eq(assets.id, id));
    else await db.insert(assets).values(d);
    await audit(user, id ? "asset.update" : "asset.create", "asset", id ?? null, { code: d.code });
    revalidatePath("/espace/patrimoine");
    return { ok: true, message: "Bien enregistré." };
  });
}

export async function deleteAssetAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("assets:write");
    const [a] = await db.delete(assets).where(eq(assets.id, id)).returning({ code: assets.code });
    await audit(user, "asset.delete", "asset", id, a);
    revalidatePath("/espace/patrimoine");
    return { ok: true };
  });
}
