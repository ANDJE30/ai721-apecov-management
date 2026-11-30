"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { fines, members, sanctions, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";

export async function createFineAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ memberId: zs.uuid(), reason: zs.text(255, 5), amount: zs.amount(), issuedAt: zs.date() }), form, async (d) => {
    const user = await assertPermission("discipline:write");
    const [f] = await db.insert(fines).values({ ...d, createdById: user.id }).returning();
    const acc = await db.select({ id: users.id }).from(users).where(eq(users.memberId, d.memberId));
    await notifyUsers(acc.map((a) => a.id), "Amende enregistrée", `${d.reason} · ${d.amount} F CFA`, "/espace/profil");
    await audit(user, "fine.create", "fine", f.id, { memberId: d.memberId, amount: d.amount });
    revalidatePath("/espace/discipline");
    return { ok: true, message: "Amende enregistrée. Le membre perd la qualité de membre en règle jusqu'au paiement." };
  });
}

export async function cancelFineAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("discipline:write");
    const [f] = await db.select().from(fines).where(eq(fines.id, id));
    if (!f || f.status !== "IMPAYEE") throw new UserError("Seule une amende impayée peut être annulée.");
    await db.update(fines).set({ status: "ANNULEE" }).where(eq(fines.id, id));
    await audit(user, "fine.cancel", "fine", id);
    revalidatePath("/espace/discipline");
    return { ok: true };
  });
}

const sanctionSchema = z.object({
  memberId: zs.uuid(),
  type: z.enum(["AVERTISSEMENT", "RETENUE_SOURCE", "SUSPENSION_BEX", "DECHEANCE", "SUSPENSION_MEMBRE", "RADIATION"]),
  reason: zs.text(1000, 5),
  decidedBy: z.enum(["AG", "BEX"]),
  startDate: zs.date(),
  endDate: zs.optDate(),
  amount: zs.optAmount(),
});

export async function createSanctionAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(sanctionSchema, form, async (d) => {
    const user = await assertPermission("discipline:write");
    if (d.type === "DECHEANCE") {
      if (!d.endDate) return { ok: false, message: "Indiquez la fin de la déchéance.", errors: { endDate: ["Obligatoire pour une déchéance."] } };
      const years = (new Date(d.endDate).getTime() - new Date(d.startDate).getTime()) / (365.25 * 86400000);
      if (years > 5) throw new UserError("La déchéance est limitée à 5 ans (art. 16 RI).");
    }
    const [s] = await db.insert(sanctions).values({ ...d, createdById: user.id }).returning();
    if (d.type === "SUSPENSION_MEMBRE") await db.update(members).set({ status: "SUSPENDU" }).where(eq(members.id, d.memberId));
    if (d.type === "RADIATION") {
      await db.update(members).set({ status: "RADIE" }).where(eq(members.id, d.memberId));
      await db.update(users).set({ isActive: false }).where(eq(users.memberId, d.memberId));
    }
    await audit(user, "sanction.create", "sanction", s.id, { type: d.type, memberId: d.memberId });
    revalidatePath("/espace/discipline");
    return { ok: true, message: "Sanction enregistrée." };
  });
}
