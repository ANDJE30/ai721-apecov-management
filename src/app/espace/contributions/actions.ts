"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, like, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { campaigns, members, orderSignatures, paymentOrders, payments } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { ORDER_SIGNER_ROLES } from "@/lib/auth/permissions";
import { audit } from "@/lib/audit";
import { notifyRoles } from "@/lib/notify";

const schema = z.object({
  title: zs.text(190),
  type: z.enum(["VOLONTAIRE", "SPECIALE", "BONNE_SEPARATION"]),
  description: zs.optText(2000),
  beneficiaryMemberId: zs.optUuid(),
  beneficiaryName: zs.optText(190),
  amountPerMember: zs.optAmount(),
  targetAmount: zs.optAmount(),
});

export async function createCampaignAction(_p: ActionState, form: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(schema, form, async (d) => {
    const user = await assertPermission("campaigns:write");
    if (!d.beneficiaryMemberId && !d.beneficiaryName) return { ok: false, message: "Indiquez le bénéficiaire.", errors: { beneficiaryName: ["Bénéficiaire requis."] } };
    const [c] = await db.insert(campaigns).values({ ...d, createdById: user.id }).returning();
    id = c.id;
    await audit(user, "campaign.create", "campaign", c.id, { type: d.type });
    return { ok: true };
  });
  if (res?.ok && id) redirect(`/espace/contributions/${id}`);
  return res;
}

export async function closeCampaignAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("campaigns:write");
    await db.update(campaigns).set({ status: "CLOTUREE", closedAt: new Date() }).where(eq(campaigns.id, id));
    await audit(user, "campaign.close", "campaign", id);
    revalidatePath(`/espace/contributions/${id}`);
    return { ok: true, message: "Campagne clôturée." };
  });
}

/** Ordre de paiement pour reverser le produit de la main levée au bénéficiaire. */
export async function remitCampaignAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("orders:create");
    const [c] = await db.select({ c: campaigns, first: members.firstName, last: members.lastName }).from(campaigns).leftJoin(members, eq(members.id, campaigns.beneficiaryMemberId)).where(eq(campaigns.id, id));
    if (!c) throw new UserError("Campagne introuvable.");
    const [{ total }] = await db.select({ total: sql<number>`coalesce(sum(${payments.amount}),0)::int` }).from(payments).where(and(eq(payments.campaignId, id), eq(payments.status, "VALIDE")));
    if (!total) throw new UserError("Aucune somme collectée.");
    const year = new Date().getFullYear();
    const [{ n }] = await db.select({ n: count() }).from(paymentOrders).where(like(paymentOrders.number, `OP-${year}-%`));
    const [op] = await db
      .insert(paymentOrders)
      .values({
        number: `OP-${year}-${String(n + 1).padStart(4, "0")}`,
        beneficiary: c.first ? `${c.first} ${c.last}` : c.c.beneficiaryName ?? "Bénéficiaire",
        purpose: `Reversement de la main levée : ${c.c.title}`,
        amount: total,
        category: "CONTRIBUTIONS",
        status: "SOUMIS",
        createdById: user.id,
        submittedAt: new Date(),
      })
      .returning();
    if (ORDER_SIGNER_ROLES.includes(user.role)) await db.insert(orderSignatures).values({ orderId: op.id, userId: user.id, role: user.role });
    await db.update(campaigns).set({ status: "CLOTUREE", closedAt: new Date() }).where(eq(campaigns.id, id));
    await notifyRoles(ORDER_SIGNER_ROLES, `Ordre ${op.number} à signer`, op.purpose, `/espace/finances/ordres/${op.id}`);
    await audit(user, "campaign.remit", "campaign", id, { orderId: op.id, total });
    redirect(`/espace/finances/ordres/${op.id}`);
  });
}
