import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { fines, payments, transactions, users } from "@/db/schema";
import { readableCode } from "./crypto";
import { PAYMENT_TYPE_LABELS, periodLabel } from "./format";
import { notifyUsers } from "./notify";

const CATEGORY: Record<string, (typeof transactions.$inferInsert)["category"]> = {
  COTISATION: "COTISATIONS",
  CONTRIBUTION_VOLONTAIRE: "CONTRIBUTIONS",
  CONTRIBUTION_SPECIALE: "CONTRIBUTIONS",
  AMENDE: "AMENDES",
  ADHESION: "ADHESIONS",
  DON: "DONS",
  AUTRE: "AUTRE",
};

export function newReceiptNumber(date: string) {
  return `REC-${date.slice(0, 7).replace("-", "")}-${readableCode(6)}`;
}

/** Valide un paiement : numéro de reçu, écriture de caisse, amende soldée, notification du membre. */
export async function finalizePayment(paymentId: string, actorId: string) {
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(payments).where(eq(payments.id, paymentId));
    if (!p) throw new Error("Paiement introuvable");
    const receiptNumber = p.receiptNumber ?? newReceiptNumber(p.paidAt);
    await tx
      .update(payments)
      .set({ status: "VALIDE", receiptNumber, validatedById: actorId, validatedAt: new Date() })
      .where(eq(payments.id, paymentId));
    await tx.insert(transactions).values({
      date: p.paidAt,
      direction: "RECETTE",
      category: CATEGORY[p.type] ?? "AUTRE",
      amount: p.amount,
      label: `${PAYMENT_TYPE_LABELS[p.type]}${p.period ? ` ${periodLabel(p.period)}` : ""} · ${receiptNumber}`,
      paymentId: p.id,
      recordedById: actorId,
    });
    if (p.fineId) await tx.update(fines).set({ status: "PAYEE" }).where(eq(fines.id, p.fineId));
  });
  const [p] = await db.select({ memberId: payments.memberId, amount: payments.amount }).from(payments).where(eq(payments.id, paymentId));
  if (p?.memberId) {
    const owners = await db.select({ id: users.id }).from(users).where(eq(users.memberId, p.memberId));
    await notifyUsers(owners.map((o) => o.id), "Paiement validé", `Votre paiement de ${p.amount} F CFA est enregistré. Le reçu est disponible.`, `/espace/recus/${paymentId}`);
  }
}
