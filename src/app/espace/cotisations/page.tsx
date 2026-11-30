import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Check, Minus, Plus, X } from "lucide-react";
import { db } from "@/db";
import { attachments, members, payments } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { activeMembersWithStanding } from "@/lib/standing";
import { getSettings } from "@/lib/settings";
import { paymentFormOptions } from "@/lib/options";
import { periodsBetween } from "@/lib/business";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, PAYMENT_TYPE_LABELS, currentPeriod, dateFr, fcfa, periodLabel, todayIso } from "@/lib/format";
import { Card, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/filters";
import { Modal } from "@/components/ui/modal";
import { InlineAction } from "@/components/ui/form";
import { PaymentForm } from "./payment-form";
import { rejectPaymentAction, validatePaymentAction } from "./actions";

export const metadata = { title: "Cotisations" };

function fiscalYears(startMonth: number) {
  const now = new Date();
  const y = now.getMonth() + 1 >= startMonth ? now.getFullYear() : now.getFullYear() - 1;
  return [y + 0, y - 1, y - 2].map((s) => `${s}-${s + 1}`);
}

export default async function DuesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePermission("dues:read");
  const sp = await searchParams;
  const s = await getSettings();
  const tab = sp.onglet ?? "grille";
  const canWrite = hasPermission(user, "dues:write");
  const years = fiscalYears(s.dues.fiscalYearStartMonth);
  const fy = years.includes(sp.exercice ?? "") ? sp.exercice! : years[0];
  const start = `${fy.slice(0, 4)}-${String(s.dues.fiscalYearStartMonth).padStart(2, "0")}`;
  const months = periodsBetween(start, `${Number(fy.slice(0, 4)) + 1}-${String(((s.dues.fiscalYearStartMonth + 10) % 12) + 1).padStart(2, "0")}`);
  const cur = currentPeriod();

  const [list, pending, opts] = await Promise.all([
    activeMembersWithStanding(),
    db
      .select({ p: payments, firstName: members.firstName, lastName: members.lastName })
      .from(payments)
      .leftJoin(members, eq(members.id, payments.memberId))
      .where(eq(payments.status, "EN_ATTENTE"))
      .orderBy(desc(payments.createdAt)),
    canWrite ? paymentFormOptions() : null,
  ]);
  const ordinary = list.filter((m) => m.category === "ORDINAIRE" && m.status === "ACTIF");
  const paidRows = ordinary.length
    ? await db
        .select({ memberId: payments.memberId, period: payments.period, amount: payments.amount })
        .from(payments)
        .where(and(eq(payments.type, "COTISATION"), eq(payments.status, "VALIDE"), inArray(payments.period, months)))
    : [];
  const paid = new Set(paidRows.map((r) => `${r.memberId}|${r.period}`));
  const totalByMonth = (p: string) => paidRows.filter((r) => r.period === p).reduce((a, r) => a + r.amount, 0);
  const rows = sp.filtre === "retard" ? ordinary.filter((m) => !m.standing.inGoodStanding) : ordinary;
  const collected = paidRows.reduce((a, r) => a + r.amount, 0);
  const due = ordinary.reduce((a, m) => a + months.filter((p) => p <= cur && p >= m.joinDate.slice(0, 7) && p >= s.dues.startPeriod).length * s.dues.monthlyAmount, 0);
  const proofs = pending.length
    ? await db.select({ ownerId: attachments.ownerId, id: attachments.id }).from(attachments).where(and(eq(attachments.ownerType, "payment"), inArray(attachments.ownerId, pending.map((x) => x.p.id))))
    : [];

  return (
    <>
      <PageHeader
        title="Cotisations"
        description={`Cotisation mensuelle : ${fcfa(s.dues.monthlyAmount)} · exercice ${fy}`}
        actions={
          canWrite && opts ? (
            <Modal trigger={<><Plus className="size-4" /> Encaisser</>} title="Enregistrer un paiement" wide>
              <PaymentForm {...opts} monthlyAmount={s.dues.monthlyAmount} today={todayIso()} />
            </Modal>
          ) : null
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Encaissé sur l'exercice" value={fcfa(collected)} tone="green" />
        <StatCard label="Attendu à ce jour" value={fcfa(due)} hint={due ? `Taux de recouvrement : ${Math.round((collected / due) * 100)} %` : undefined} />
        <StatCard label="Membres en retard" value={ordinary.filter((m) => !m.standing.inGoodStanding).length} tone="red" />
      </div>
      <Tabs
        base={`/espace/cotisations?exercice=${fy}`}
        active={tab}
        tabs={[
          { key: "grille", label: "Grille annuelle" },
          { key: "attente", label: "Déclarations à valider", count: pending.length },
          { key: "historique", label: "Derniers encaissements" },
        ]}
      />

      {tab === "grille" ? (
        <Card>
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-4 text-sm">
            <span className="font-semibold">Exercice :</span>
            {years.map((y) => (
              <Link key={y} href={`?exercice=${y}${sp.filtre ? `&filtre=${sp.filtre}` : ""}`} className={`rounded-lg px-3 py-1.5 font-semibold ${y === fy ? "bg-brand-800 text-white" : "bg-surface-2 hover:bg-border"}`}>
                {y}
              </Link>
            ))}
            <span className="mx-2 h-5 w-px bg-border" />
            <Link href={`?exercice=${fy}`} className={`rounded-lg px-3 py-1.5 font-semibold ${!sp.filtre ? "bg-surface-2 ring-1 ring-border" : "hover:bg-surface-2"}`}>Tous</Link>
            <Link href={`?exercice=${fy}&filtre=retard`} className={`rounded-lg px-3 py-1.5 font-semibold ${sp.filtre === "retard" ? "bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-950/40 dark:text-red-300" : "hover:bg-surface-2"}`}>En retard</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-surface-2">Membre</th>
                  {months.map((p) => (
                    <th key={p} className="text-center whitespace-nowrap">{periodLabel(p).replace(/ \d{4}$/, "")}</th>
                  ))}
                  <th className="text-right">Arriérés</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td className="sticky left-0 z-10 bg-surface whitespace-nowrap">
                      <Link href={`/espace/membres/${m.id}?onglet=cotisations`} className="font-semibold hover:underline">
                        {m.lastName} {m.firstName.split(" ")[0]}
                      </Link>
                    </td>
                    {months.map((p) => {
                      const applicable = p >= m.joinDate.slice(0, 7) && p >= s.dues.startPeriod;
                      const ok = paid.has(`${m.id}|${p}`);
                      return (
                        <td key={p} className="px-1 text-center">
                          {!applicable ? (
                            <Minus className="mx-auto size-3.5 text-muted/50" aria-label="Non exigible" />
                          ) : ok ? (
                            <span className="mx-auto flex size-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300" title={`${periodLabel(p, true)} : payé`}>
                              <Check className="size-3.5" />
                            </span>
                          ) : p <= cur ? (
                            <span className="mx-auto flex size-6 items-center justify-center rounded-md bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300" title={`${periodLabel(p, true)} : impayé`}>
                              <X className="size-3.5" />
                            </span>
                          ) : (
                            <span className="mx-auto block size-6 rounded-md border border-dashed border-border" title="À venir" />
                          )}
                        </td>
                      );
                    })}
                    <td className="text-right font-semibold whitespace-nowrap tabular-nums">{m.standing.arrearsAmount ? fcfa(m.standing.arrearsAmount) : "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-surface-2 font-semibold">
                  <td className="sticky left-0 bg-surface-2 px-4 py-3">Total encaissé</td>
                  {months.map((p) => (
                    <td key={p} className="px-1 py-3 text-center text-[11px] tabular-nums">{totalByMonth(p) ? `${Math.round(totalByMonth(p) / 1000)}k` : "—"}</td>
                  ))}
                  <td className="px-4 py-3 text-right tabular-nums">{fcfa(collected)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      ) : null}

      {tab === "attente" ? (
        <Card>
          <CardHeader title="Déclarations Mobile Money et virements" description="Rapprochez chaque référence avec le relevé avant validation : le reçu n'est émis qu'à ce moment." />
          {pending.length === 0 ? (
            <EmptyState title="Aucune déclaration en attente" />
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Membre</th>
                    <th>Objet</th>
                    <th>Montant</th>
                    <th className="hidden md:table-cell">Mode et référence</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {pending.map(({ p, firstName, lastName }) => {
                    const proof = proofs.find((x) => x.ownerId === p.id);
                    return (
                      <tr key={p.id}>
                        <td className="font-semibold">{firstName} {lastName}</td>
                        <td>
                          {PAYMENT_TYPE_LABELS[p.type]} {p.period ? `· ${periodLabel(p.period)}` : ""}
                          <span className="block text-xs text-muted">payé le {dateFr(p.paidAt)}</span>
                        </td>
                        <td className="font-semibold tabular-nums">{fcfa(p.amount)}</td>
                        <td className="hidden md:table-cell">
                          {PAYMENT_METHOD_LABELS[p.method]} <span className="font-mono text-xs">{p.reference}</span>
                          {proof ? (
                            <a href={`/espace/fichiers/${proof.id}`} className="ml-2 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">Justificatif</a>
                          ) : null}
                        </td>
                        <td className="text-right whitespace-nowrap">
                          {hasPermission(user, "dues:validate") ? (
                            <div className="flex justify-end gap-1.5">
                              <InlineAction action={validatePaymentAction} fields={{ id: p.id }} variant="success">Valider</InlineAction>
                              <InlineAction action={rejectPaymentAction} fields={{ id: p.id, reason: "Référence introuvable sur le relevé" }} variant="outline" confirm="Rejeter cette déclaration ?">Rejeter</InlineAction>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {tab === "historique" ? <History canCancel={hasPermission(user, "dues:validate")} /> : null}
    </>
  );
}

async function History({ canCancel }: { canCancel: boolean }) {
  const rows = await db
    .select({ p: payments, firstName: members.firstName, lastName: members.lastName })
    .from(payments)
    .leftJoin(members, eq(members.id, payments.memberId))
    .where(inArray(payments.status, ["VALIDE", "REJETE"]))
    .orderBy(desc(payments.createdAt))
    .limit(60);
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Reçu</th>
              <th>Payeur</th>
              <th>Objet</th>
              <th>Montant</th>
              <th>État</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, firstName, lastName }) => (
              <tr key={p.id}>
                <td className="font-mono text-xs">{p.receiptNumber ?? "—"}</td>
                <td>{firstName ? `${firstName} ${lastName}` : p.payerName}</td>
                <td>
                  {PAYMENT_TYPE_LABELS[p.type]} {p.period ? `· ${periodLabel(p.period)}` : ""}
                  <span className="block text-xs text-muted">{dateFr(p.paidAt)} · {PAYMENT_METHOD_LABELS[p.method]}</span>
                </td>
                <td className="font-semibold tabular-nums">{fcfa(p.amount)}</td>
                <td>
                  <StatusBadge status={p.status} label={PAYMENT_STATUS_LABELS[p.status]} />
                </td>
                <td className="text-right whitespace-nowrap">
                  {p.status === "VALIDE" ? (
                    <div className="flex justify-end gap-1.5">
                      <Link href={`/espace/recus/${p.id}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Reçu</Link>
                      {canCancel ? (
                        <InlineAction action={rejectPaymentAction} fields={{ id: p.id, reason: "Annulation d'un encaissement erroné" }} variant="ghost" confirm="Annuler cet encaissement ? L'écriture de caisse sera retirée.">
                          Annuler
                        </InlineAction>
                      ) : null}
                    </div>
                  ) : (
                    <Badge>{p.notes ?? "Rejeté"}</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
