"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, like } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assistanceRequests, budgetLines, budgets, orderSignatures, paymentOrders, transactions, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { ORDER_SIGNER_ROLES } from "@/lib/auth/permissions";
import { audit } from "@/lib/audit";
import { notifyRoles, notifyUsers } from "@/lib/notify";
import { todayIso } from "@/lib/format";

const CATS = ["COTISATIONS", "CONTRIBUTIONS", "AMENDES", "ADHESIONS", "DONS", "ASSISTANCE", "DELEGATION", "FONCTIONNEMENT", "PATRIMOINE", "EVENEMENTS", "AUTRE"] as const;

async function nextOrderNumber() {
  const year = new Date().getFullYear();
  const [{ n }] = await db.select({ n: count() }).from(paymentOrders).where(like(paymentOrders.number, `OP-${year}-%`));
  return `OP-${year}-${String(n + 1).padStart(4, "0")}`;
}

const orderSchema = z.object({
  beneficiary: zs.text(190),
  purpose: zs.text(500, 5),
  amount: zs.amount(),
  category: z.enum(CATS),
  budgetLineId: zs.optUuid(),
  delegationId: zs.optUuid(),
});

export async function createOrderAction(_p: ActionState, form: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(orderSchema, form, async (d) => {
    const user = await assertPermission("orders:create");
    const [op] = await db
      .insert(paymentOrders)
      .values({ ...d, number: await nextOrderNumber(), status: "SOUMIS", createdById: user.id, submittedAt: new Date() })
      .returning();
    id = op.id;
    if (ORDER_SIGNER_ROLES.includes(user.role)) await db.insert(orderSignatures).values({ orderId: op.id, userId: user.id, role: user.role });
    await notifyRoles(ORDER_SIGNER_ROLES, `Ordre de paiement ${op.number} à signer`, `${op.beneficiary} · ${op.amount} F CFA`, `/espace/finances/ordres/${op.id}`);
    await audit(user, "order.create", "payment_order", op.id, { amount: op.amount, category: op.category });
    return { ok: true };
  });
  if (res?.ok && id) redirect(`/espace/finances/ordres/${id}`);
  return res;
}

/**
 * Signature d'un ordre : double signature obligatoire, celle du Trésorier
 * et celle du Président ou du Vice-président (séparation des pouvoirs).
 */
export async function signOrderAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("orders:sign");
    if (!ORDER_SIGNER_ROLES.includes(user.role)) throw new UserError("Votre fonction ne permet pas de signer les ordres de paiement.");
    const [op] = await db.select().from(paymentOrders).where(eq(paymentOrders.id, id));
    if (!op || op.status !== "SOUMIS") throw new UserError("Cet ordre n'est pas en attente de signature.");
    const sigs = await db.select().from(orderSignatures).where(eq(orderSignatures.orderId, id));
    if (sigs.some((s) => s.userId === user.id)) throw new UserError("Vous avez déjà signé cet ordre.");
    if (user.role !== "TRESORIER" && sigs.some((s) => s.role === "PRESIDENT" || s.role === "VICE_PRESIDENT"))
      throw new UserError("La signature présidentielle est déjà apposée : la seconde doit être celle du Trésorier.");
    if (user.role === "TRESORIER" && sigs.some((s) => s.role === "TRESORIER")) throw new UserError("La signature du Trésorier est déjà apposée.");
    await db.insert(orderSignatures).values({ orderId: id, userId: user.id, role: user.role });
    const all = [...sigs.map((s) => s.role), user.role];
    const approved = all.includes("TRESORIER") && (all.includes("PRESIDENT") || all.includes("VICE_PRESIDENT"));
    if (approved) {
      await db.update(paymentOrders).set({ status: "APPROUVE", approvedAt: new Date() }).where(eq(paymentOrders.id, id));
      await notifyRoles(["TRESORIER"], `Ordre ${op.number} approuvé`, "Décaissement possible contre reçu du bénéficiaire.", `/espace/finances/ordres/${id}`);
    }
    await audit(user, "order.sign", "payment_order", id, { approved });
    revalidatePath(`/espace/finances/ordres/${id}`);
    return { ok: true, message: approved ? "Signature apposée : l'ordre est approuvé." : "Signature apposée. Une seconde signature est requise." };
  });
}

export async function rejectOrderAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), reason: zs.text(500, 3) }), form, async ({ id, reason }) => {
    const user = await assertPermission("orders:sign");
    const [op] = await db.select().from(paymentOrders).where(eq(paymentOrders.id, id));
    if (!op || !["SOUMIS", "APPROUVE"].includes(op.status)) throw new UserError("Cet ordre ne peut plus être rejeté.");
    await db.update(paymentOrders).set({ status: "REJETE", rejectionReason: reason }).where(eq(paymentOrders.id, id));
    if (op.createdById) await notifyUsers([op.createdById], `Ordre ${op.number} rejeté`, reason, `/espace/finances/ordres/${id}`);
    await audit(user, "order.reject", "payment_order", id, { reason });
    revalidatePath(`/espace/finances/ordres/${id}`);
    return { ok: true, message: "Ordre rejeté." };
  });
}

const paySchema = z.object({ id: zs.uuid(), odReference: zs.text(120), paidOn: zs.date() });

/** Décaissement : écriture de dépense, dossier d'assistance marqué « versé ». */
export async function payOrderAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(paySchema, form, async ({ id, odReference, paidOn }) => {
    const user = await assertPermission("orders:pay");
    if (paidOn > todayIso()) throw new UserError("Date future impossible.");
    await db.transaction(async (tx) => {
      const [op] = await tx.select().from(paymentOrders).where(eq(paymentOrders.id, id)).for("update");
      if (!op || op.status !== "APPROUVE") throw new UserError("Seul un ordre approuvé (double signature) peut être payé.");
      await tx.update(paymentOrders).set({ status: "PAYE", paidAt: new Date(`${paidOn}T12:00:00Z`), paidById: user.id, odReference }).where(eq(paymentOrders.id, id));
      await tx.insert(transactions).values({ date: paidOn, direction: "DEPENSE", category: op.category, amount: op.amount, label: `${op.number} · ${op.purpose}`, orderId: op.id, recordedById: user.id });
      if (op.assistanceId) await tx.update(assistanceRequests).set({ status: "VERSE" }).where(eq(assistanceRequests.id, op.assistanceId));
    });
    const [op] = await db.select().from(paymentOrders).where(eq(paymentOrders.id, id));
    if (op.assistanceId) {
      const [a] = await db.select({ memberId: assistanceRequests.memberId }).from(assistanceRequests).where(eq(assistanceRequests.id, op.assistanceId));
      const owners = a ? await db.select({ id: users.id }).from(users).where(eq(users.memberId, a.memberId)) : [];
      await notifyUsers(owners.map((o) => o.id), "Assistance versée", `${op.amount} F CFA · ordre ${op.number}`, `/espace/assistances/${op.assistanceId}`);
    }
    await audit(user, "order.pay", "payment_order", id, { amount: op.amount, odReference });
    revalidatePath(`/espace/finances/ordres/${id}`);
    revalidatePath("/espace/finances");
    return { ok: true, message: "Décaissement enregistré dans le journal de caisse." };
  });
}

export async function cancelOrderAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("orders:create");
    const [op] = await db.select().from(paymentOrders).where(eq(paymentOrders.id, id));
    if (!op || !["BROUILLON", "SOUMIS"].includes(op.status)) throw new UserError("Seul un ordre non approuvé peut être annulé.");
    await db.update(paymentOrders).set({ status: "ANNULE" }).where(eq(paymentOrders.id, id));
    await audit(user, "order.cancel", "payment_order", id);
    revalidatePath(`/espace/finances/ordres/${id}`);
    return { ok: true, message: "Ordre annulé." };
  });
}

/* ------------------------------ Budget ------------------------------ */

export async function createBudgetAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ fiscalYear: z.string().regex(/^\d{4}-\d{4}$/, "Format : 2026-2027"), label: zs.text(190) }), form, async (d) => {
    const user = await assertPermission("budget:write");
    const [exists] = await db.select({ id: budgets.id }).from(budgets).where(eq(budgets.fiscalYear, d.fiscalYear));
    if (exists) throw new UserError("Un budget existe déjà pour cet exercice.");
    const [b] = await db.insert(budgets).values(d).returning();
    await audit(user, "budget.create", "budget", b.id);
    revalidatePath("/espace/finances");
    return { ok: true, message: "Budget créé : ajoutez les lignes puis faites-le voter en AG." };
  });
}

export async function addBudgetLineAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(
    z.object({ budgetId: zs.uuid(), direction: z.enum(["RECETTE", "DEPENSE"]), category: z.enum(CATS), label: zs.text(190), plannedAmount: zs.amount(0) }),
    form,
    async (d) => {
      const user = await assertPermission("budget:write");
      const [b] = await db.select().from(budgets).where(eq(budgets.id, d.budgetId));
      if (!b || b.status !== "PROJET") throw new UserError("Un budget voté ne se modifie plus : il faut un budget rectificatif voté en AG.");
      await db.insert(budgetLines).values(d);
      await audit(user, "budget.line_add", "budget", d.budgetId, { label: d.label, amount: d.plannedAmount });
      revalidatePath("/espace/finances");
      return { ok: true, message: "Ligne ajoutée." };
    },
  );
}

export async function voteBudgetAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), votedAt: zs.date() }), form, async ({ id, votedAt }) => {
    const user = await assertPermission("budget:write");
    await db.update(budgets).set({ status: "VOTE", votedAt }).where(and(eq(budgets.id, id), eq(budgets.status, "PROJET")));
    await audit(user, "budget.vote", "budget", id, { votedAt });
    revalidatePath("/espace/finances");
    return { ok: true, message: "Budget marqué comme voté par l'Assemblée générale." };
  });
}
