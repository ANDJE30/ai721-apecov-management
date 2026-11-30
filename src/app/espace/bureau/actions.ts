"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { emiTeams, mandates } from "@/db/schema";
import { runAction, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";

const POSITIONS = ["PRESIDENT", "VICE_PRESIDENT", "SECRETAIRE_GENERAL", "SECRETAIRE_ADJOINT", "TRESORIER", "COMMISSAIRE_COMPTES", "COMMISSION_CONTROLE", "CONSEILLER", "DELEGUE", "CHARGE_MISSION"] as const;

export async function addMandateAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ memberId: zs.uuid(), position: z.enum(POSITIONS), title: zs.optText(120), startDate: zs.date(), endDate: zs.optDate() }), form, async (d) => {
    const user = await assertPermission("members:write");
    await db.insert(mandates).values(d);
    await audit(user, "mandate.create", "member", d.memberId, { position: d.position });
    revalidatePath("/espace/bureau");
    revalidatePath("/");
    return { ok: true, message: "Mandat enregistré. Pensez à attribuer le rôle correspondant au compte (Comptes et rôles)." };
  });
}

export async function endMandateAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), endDate: zs.date() }), form, async ({ id, endDate }) => {
    const user = await assertPermission("members:write");
    await db.update(mandates).set({ isActive: false, endDate }).where(eq(mandates.id, id));
    await audit(user, "mandate.end", "mandate", id);
    revalidatePath("/espace/bureau");
    revalidatePath("/");
    return { ok: true, message: "Mandat clôturé." };
  });
}

export async function saveTeamAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.optUuid(), name: zs.text(120), description: zs.optText(500), captainId: zs.optUuid(), viceCaptainId: zs.optUuid() }), form, async ({ id, ...d }) => {
    const user = await assertPermission("members:write");
    if (id) await db.update(emiTeams).set(d).where(eq(emiTeams.id, id));
    else await db.insert(emiTeams).values(d);
    await audit(user, id ? "emi.update" : "emi.create", "emi", id ?? null, { name: d.name });
    revalidatePath("/espace/bureau");
    return { ok: true, message: "Équipe enregistrée." };
  });
}
