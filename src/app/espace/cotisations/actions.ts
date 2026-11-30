"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attachments, payments, transactions, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission, assertUser } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { periodsBetween } from "@/lib/business";
import { checkUpload } from "@/lib/files";
import { finalizePayment } from "@/lib/payments";
import { notifyRoles, notifyUsers } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { todayIso } from "@/lib/format";

const recordSchema = z
  .object({
    memberId: zs.optUuid(),
    payerName: zs.optText(190),
    type: z.enum(["COTISATION", "CONTRIBUTION_VOLONTAIRE", "CONTRIBUTION_SPECIALE", "AMENDE", "ADHESION", "DON", "AUTRE"]),
    method: z.enum(["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "VIREMENT", "RETENUE_SALAIRE", "CHEQUE"]),
    amount: zs.amount(),
    fromPeriod: z.string().optional(),
    toPeriod: z.string().optional(),
    campaignId: zs.optUuid(),
    fineId: zs.optUuid(),
    reference: zs.optText(120),
    paidAt: zs.date(),
    notes: zs.optText(500),
  })
  .refine((d) => d.memberId || d.payerName, { path: ["payerName"], message: "Choisissez un membre ou saisissez le nom du payeur." })
  .refine((d) => d.type !== "COTISATION" || (d.memberId && d.fromPeriod && /^\d{4}-\d{2}$/.test(d.fromPeriod)), {
    path: ["fromPeriod"],
    message: "Pour une cotisation, indiquez le membre et le premier mois réglé.",
  })
  .refine((d) => d.paidAt <= todayIso(), { path: ["paidAt"], message: "La date ne peut pas être dans le futur." });

/** Encaissement par la trésorerie : un paiement (et un reçu) par mois de cotisation réglé. */
export async function recordPaymentAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(recordSchema, form, async (d) => {
    const user = await assertPermission("dues:write");
    const periods =
      d.type === "COTISATION" ? periodsBetween(d.fromPeriod!, d.toPeriod && /^\d{4}-\d{2}$/.test(d.toPeriod) ? d.toPeriod : d.fromPeriod!) : [null];
    if (periods.length === 0) throw new UserError("Le dernier mois doit être postérieur au premier.");
    if (periods.length > 24) throw new UserError("24 mois au maximum par encaissement.");
    if (d.type === "COTISATION") {
      const existing = await db
        .select({ period: payments.period })
        .from(payments)
        .where(and(eq(payments.memberId, d.memberId!), eq(payments.type, "COTISATION"), ne(payments.status, "REJETE"), inArray(payments.period, periods as string[])));
      if (existing.length) throw new UserError(`Déjà enregistré pour : ${existing.map((e) => e.period).join(", ")}.`);
    }
    const ids: string[] = [];
    for (const period of periods) {
      const [row] = await db
        .insert(payments)
        .values({
          memberId: d.memberId,
          payerName: d.memberId ? null : d.payerName,
          type: d.type,
          method: d.method,
          amount: d.amount,
          period,
          campaignId: d.campaignId,
          fineId: d.fineId,
          reference: d.reference,
          paidAt: d.paidAt,
          notes: d.notes,
          status: "EN_ATTENTE",
          recordedById: user.id,
        })
        .returning({ id: payments.id });
      await finalizePayment(row.id, user.id);
      ids.push(row.id);
    }
    await audit(user, "payment.record", "payment", ids[0], { type: d.type, count: ids.length, amount: d.amount * ids.length, memberId: d.memberId });
    revalidatePath("/espace/cotisations");
    revalidatePath("/espace/finances");
    return {
      ok: true,
      message: ids.length > 1 ? `${ids.length} paiements enregistrés (${d.amount * ids.length} F CFA). Reçus générés.` : "Paiement enregistré, reçu généré.",
      data: { receiptId: ids[0], keepOpen: true },
    };
  });
}

export async function validatePaymentAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("dues:validate");
    const [p] = await db.select().from(payments).where(eq(payments.id, id));
    if (!p || p.status !== "EN_ATTENTE") throw new UserError("Ce paiement n'est plus en attente.");
    if (p.memberId && p.memberId === user.memberId) throw new UserError("Vous ne pouvez pas valider votre propre déclaration : demandez à un autre membre habilité.");
    await finalizePayment(id, user.id);
    await audit(user, "payment.validate", "payment", id, { amount: p.amount });
    revalidatePath("/espace/cotisations");
    return { ok: true, message: "Paiement validé." };
  });
}

export async function rejectPaymentAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), reason: zs.text(300).optional() }), form, async ({ id, reason }) => {
    const user = await assertPermission("dues:validate");
    const [p] = await db.select().from(payments).where(eq(payments.id, id));
    if (!p) throw new UserError("Paiement introuvable.");
    await db.delete(transactions).where(eq(transactions.paymentId, id));
    await db.update(payments).set({ status: "REJETE", notes: reason ?? p.notes, validatedById: user.id, validatedAt: new Date() }).where(eq(payments.id, id));
    if (p.memberId) {
      const owners = await db.select({ id: users.id }).from(users).where(eq(users.memberId, p.memberId));
      await notifyUsers(owners.map((o) => o.id), "Paiement non validé", reason ?? "Votre déclaration n'a pas pu être rapprochée. Contactez le Trésorier.", "/espace/profil");
    }
    await audit(user, "payment.reject", "payment", id, { reason, previous: p.status });
    revalidatePath("/espace/cotisations");
    revalidatePath("/espace/finances");
    return { ok: true, message: p.status === "VALIDE" ? "Paiement annulé et écriture de caisse retirée." : "Déclaration rejetée." };
  });
}

const declareSchema = z
  .object({
    method: z.enum(["ORANGE_MONEY", "MTN_MOMO", "VIREMENT", "ESPECES"]),
    fromPeriod: zs.period(),
    toPeriod: z.union([z.literal(""), zs.period()]).optional(),
    reference: zs.text(120),
    paidAt: zs.date(),
  })
  .refine((d) => d.paidAt <= todayIso(), { path: ["paidAt"], message: "Date future impossible." });

/** Déclaration par le membre d'un paiement Mobile Money : en attente de validation par le Trésorier. */
export async function declarePaymentAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(declareSchema, form, async (d) => {
    const user = await assertUser();
    if (!user.memberId) throw new UserError("Votre compte n'est rattaché à aucune fiche membre.");
    const s = await getSettings();
    const periods = periodsBetween(d.fromPeriod, d.toPeriod || d.fromPeriod);
    if (!periods.length || periods.length > 12) throw new UserError("Choisissez entre 1 et 12 mois.");
    const existing = await db
      .select({ period: payments.period })
      .from(payments)
      .where(and(eq(payments.memberId, user.memberId), eq(payments.type, "COTISATION"), ne(payments.status, "REJETE"), inArray(payments.period, periods)));
    if (existing.length) throw new UserError(`Mois déjà réglés ou déclarés : ${existing.map((e) => e.period).join(", ")}.`);
    const proof = await checkUpload(form.get("proof") as File | null);
    if (typeof proof === "string") return { ok: false, message: proof, errors: { proof: [proof] } };
    let first = "";
    for (const period of periods) {
      const [row] = await db
        .insert(payments)
        .values({
          memberId: user.memberId,
          type: "COTISATION",
          method: d.method,
          amount: s.dues.monthlyAmount,
          period,
          reference: d.reference,
          paidAt: d.paidAt,
          status: "EN_ATTENTE",
          recordedById: user.id,
          notes: "Déclaré par le membre depuis son espace",
        })
        .returning({ id: payments.id });
      first ||= row.id;
    }
    if (proof) await db.insert(attachments).values({ ownerType: "payment", ownerId: first, uploadedById: user.id, ...proof });
    await notifyRoles(["TRESORIER"], "Paiement déclaré à valider", `${user.memberName ?? user.displayName} · ${periods.length} mois · réf. ${d.reference}`, "/espace/cotisations?onglet=attente");
    await audit(user, "payment.declare", "payment", first, { periods, method: d.method });
    revalidatePath("/espace/profil");
    return { ok: true, message: `Déclaration envoyée pour ${periods.length} mois. Le Trésorier la validera après rapprochement.` };
  });
}
