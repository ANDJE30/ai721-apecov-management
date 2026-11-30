"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { familyMembers, members, payments, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { randomToken } from "@/lib/crypto";

const memberSchema = z.object({
  firstName: zs.text(100),
  lastName: zs.text(100),
  gender: z.enum(["M", "F", ""]).transform((v) => (v ? v : null)),
  birthDate: zs.optDate(),
  phone: zs.optPhone(),
  whatsapp: zs.optPhone(),
  email: zs.optEmail(),
  address: zs.optText(255),
  collegeFunction: zs.optText(120),
  department: zs.optText(120),
  category: z.enum(["HONNEUR", "ORDINAIRE", "SYMPATHISANT"]),
  status: z.enum(["ACTIF", "SUSPENDU", "DEMISSIONNAIRE", "RADIE", "PARTI", "DECEDE"]),
  joinDate: zs.date(),
  leftDate: zs.optDate(),
  emiTeamId: zs.optUuid(),
  emergencyContact: zs.optText(190),
  notes: zs.optText(2000),
});

async function nextMatricule(): Promise<string> {
  const [row] = await db
    .select({ max: sql<number>`coalesce(max(nullif(regexp_replace(${members.matricule}, '\\D', '', 'g'), '')::int), 0)` })
    .from(members);
  return `APC-${String(Number(row.max) + 1).padStart(4, "0")}`;
}

export async function createMemberAction(_p: ActionState, form: FormData): Promise<ActionState> {
  let newId = "";
  const res = await runAction(memberSchema, form, async (d) => {
    const user = await assertPermission("members:write");
    for (let attempt = 0; attempt < 3 && !newId; attempt++) {
      try {
        const [row] = await db
          .insert(members)
          .values({ ...d, lastName: d.lastName.toUpperCase(), matricule: await nextMatricule(), cardToken: randomToken(24) })
          .returning({ id: members.id, matricule: members.matricule });
        newId = row.id;
        await audit(user, "member.create", "member", row.id, { matricule: row.matricule });
      } catch (e) {
        if (attempt === 2) throw e;
      }
    }
    revalidatePath("/espace/membres");
    return { ok: true };
  });
  if (res?.ok && newId) redirect(`/espace/membres/${newId}?cree=1`);
  return res;
}

export async function updateMemberAction(_p: ActionState, form: FormData): Promise<ActionState> {
  const id = String(form.get("id") ?? "");
  const res = await runAction(memberSchema.extend({ id: zs.uuid() }), form, async ({ id: memberId, ...d }) => {
    const user = await assertPermission("members:write");
    const [before] = await db.select().from(members).where(eq(members.id, memberId));
    if (!before) throw new UserError("Membre introuvable.");
    await db.update(members).set({ ...d, lastName: d.lastName.toUpperCase() }).where(eq(members.id, memberId));
    const changed = Object.keys(d).filter((k) => String(before[k as keyof typeof before] ?? "") !== String(d[k as keyof typeof d] ?? ""));
    await audit(user, "member.update", "member", memberId, { fields: changed });
    // Un membre parti, radié ou décédé perd l'accès à son compte.
    if (["RADIE", "DECEDE"].includes(d.status)) await db.update(users).set({ isActive: false }).where(eq(users.memberId, memberId));
    revalidatePath(`/espace/membres/${memberId}`);
    return { ok: true };
  });
  if (res?.ok) redirect(`/espace/membres/${id}?maj=1`);
  return res;
}

export async function deleteMemberAction(_p: ActionState, form: FormData): Promise<ActionState> {
  const res = await runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("members:delete");
    const [{ n }] = await db.select({ n: count() }).from(payments).where(eq(payments.memberId, id));
    if (n > 0) throw new UserError("Ce membre a un historique financier : changez plutôt son statut (radié, parti…) pour conserver la traçabilité.");
    const [m] = await db.delete(members).where(eq(members.id, id)).returning({ matricule: members.matricule });
    await audit(user, "member.delete", "member", id, { matricule: m?.matricule });
    return { ok: true };
  });
  if (res?.ok) redirect("/espace/membres?supprime=1");
  return res;
}

const familySchema = z.object({
  memberId: zs.uuid(),
  relation: z.enum(["CONJOINT", "ENFANT", "PERE", "MERE", "AUTRE"]),
  fullName: zs.text(190),
  birthDate: zs.optDate(),
});

export async function addFamilyAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(familySchema, form, async (d) => {
    const user = await assertPermission("members:write");
    await db.insert(familyMembers).values(d);
    await audit(user, "member.family_add", "member", d.memberId, { relation: d.relation });
    revalidatePath(`/espace/membres/${d.memberId}`);
    return { ok: true, message: "Ayant droit ajouté." };
  });
}

export async function removeFamilyAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), memberId: zs.uuid() }), form, async ({ id, memberId }) => {
    const user = await assertPermission("members:write");
    await db.delete(familyMembers).where(and(eq(familyMembers.id, id), eq(familyMembers.memberId, memberId)));
    await audit(user, "member.family_remove", "member", memberId);
    revalidatePath(`/espace/membres/${memberId}`);
    return { ok: true };
  });
}

export async function regenerateCardAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("members:write");
    await db.update(members).set({ cardToken: randomToken(24) }).where(eq(members.id, id));
    await audit(user, "member.card_regenerated", "member", id);
    revalidatePath(`/espace/membres/${id}`);
    return { ok: true, message: "Nouveau QR code généré : l'ancienne carte n'est plus reconnue." };
  });
}
