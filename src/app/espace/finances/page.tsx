import Link from "next/link";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { Download, FilePlus2, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { db } from "@/db";
import { budgetLines, budgets, paymentOrders, transactions, users } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { getSettings } from "@/lib/settings";
import { ORDER_STATUS_LABELS, TX_CATEGORY_LABELS, dateFr, fcfa, todayIso } from "@/lib/format";
import { Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Tabs } from "@/components/ui/filters";
import { Modal } from "@/components/ui/modal";
import { ProgressBar } from "@/components/ui/charts";
import { BudgetForm, BudgetLineForm, OrderForm, VoteBudgetForm } from "./finance-forms";

export const metadata = { title: "Trésorerie" };

export default async function FinancesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePermission("finance:read");
  const sp = await searchParams;
  const tab = sp.onglet ?? "journal";
  const s = await getSettings();
  const [totals] = await db
    .select({
      inflow: sql<number>`coalesce(sum(case when ${transactions.direction}='RECETTE' then ${transactions.amount} end),0)::int`,
      outflow: sql<number>`coalesce(sum(case when ${transactions.direction}='DEPENSE' then ${transactions.amount} end),0)::int`,
    })
    .from(transactions);
  const toSign = await db.select({ n: sql<number>`count(*)::int` }).from(paymentOrders).where(eq(paymentOrders.status, "SOUMIS"));
  return (
    <>
      <PageHeader
        title="Trésorerie"
        description="Journal de caisse, ordres de paiement à double signature et budget de l'exercice."
        actions={
          <>
            <a href={`/espace/finances/export?du=${sp.du ?? ""}&au=${sp.au ?? ""}`} className={buttonClass("outline")}>
              <Download className="size-4" /> Journal (CSV)
            </a>
            {hasPermission(user, "orders:create") ? (
              <Modal trigger={<><FilePlus2 className="size-4" /> Ordre de paiement</>} title="Nouvel ordre de paiement" description="Tout décaissement passe par un ordre signé par le Trésorier et le Président (ou le Vice-président)." wide>
                <OrderForm budgetLines={await currentBudgetLineOptions()} />
              </Modal>
            ) : null}
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Solde de caisse" value={fcfa(totals.inflow - totals.outflow)} icon={<Wallet className="size-5" />} tone="brand" />
        <StatCard label="Total des recettes" value={fcfa(totals.inflow)} icon={<TrendingUp className="size-5" />} tone="green" />
        <StatCard label="Total des dépenses" value={fcfa(totals.outflow)} icon={<TrendingDown className="size-5" />} tone="accent" />
      </div>
      <Tabs
        base="/espace/finances"
        active={tab}
        tabs={[
          { key: "journal", label: "Journal de caisse" },
          { key: "ordres", label: "Ordres de paiement", count: toSign[0].n },
          { key: "budget", label: "Budget" },
          { key: "bilan", label: "Bilan par catégorie" },
        ]}
      />
      {tab === "journal" ? <Journal du={sp.du} au={sp.au} /> : null}
      {tab === "ordres" ? <Orders /> : null}
      {tab === "budget" ? <Budget canWrite={hasPermission(user, "budget:write")} startMonth={s.dues.fiscalYearStartMonth} /> : null}
      {tab === "bilan" ? <Summary /> : null}
    </>
  );
}

async function currentBudgetLineOptions() {
  const rows = await db
    .select({ id: budgetLines.id, label: budgetLines.label, fy: budgets.fiscalYear })
    .from(budgetLines)
    .innerJoin(budgets, eq(budgets.id, budgetLines.budgetId))
    .where(and(eq(budgets.status, "VOTE"), eq(budgetLines.direction, "DEPENSE")));
  return rows.map((r) => ({ value: r.id, label: `${r.fy} · ${r.label}` }));
}

async function Journal({ du, au }: { du?: string; au?: string }) {
  const valid = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined);
  const rows = await db
    .select({ t: transactions, by: users.displayName })
    .from(transactions)
    .leftJoin(users, eq(users.id, transactions.recordedById))
    .where(and(valid(du) ? gte(transactions.date, valid(du)!) : undefined, valid(au) ? lte(transactions.date, valid(au)!) : undefined))
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .limit(300);
  return (
    <Card>
      <form method="get" className="flex flex-wrap items-end gap-3 border-b border-border p-4">
        <input type="hidden" name="onglet" value="journal" />
        <label className="text-sm">
          <span className="label">Du</span>
          <input type="date" name="du" defaultValue={du} className="input" />
        </label>
        <label className="text-sm">
          <span className="label">Au</span>
          <input type="date" name="au" defaultValue={au} className="input" />
        </label>
        <button className={buttonClass("primary")} type="submit">Filtrer</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState title="Aucune écriture sur la période" />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Libellé</th>
                <th className="hidden md:table-cell">Catégorie</th>
                <th className="text-right">Recette</th>
                <th className="text-right">Dépense</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ t, by }) => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap text-muted">{dateFr(t.date)}</td>
                  <td>
                    {t.orderId ? <Link href={`/espace/finances/ordres/${t.orderId}`} className="hover:underline">{t.label}</Link> : t.label}
                    <span className="block text-xs text-muted">Saisi par {by ?? "—"}</span>
                  </td>
                  <td className="hidden md:table-cell">{TX_CATEGORY_LABELS[t.category]}</td>
                  <td className="text-right font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">{t.direction === "RECETTE" ? fcfa(t.amount) : ""}</td>
                  <td className="text-right font-semibold text-accent-700 tabular-nums dark:text-accent-300">{t.direction === "DEPENSE" ? fcfa(t.amount) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

async function Orders() {
  const rows = await db.select().from(paymentOrders).orderBy(desc(paymentOrders.createdAt)).limit(100);
  return (
    <Card>
      {rows.length === 0 ? (
        <EmptyState title="Aucun ordre de paiement" />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Numéro</th>
                <th>Bénéficiaire et objet</th>
                <th>Montant</th>
                <th>État</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/espace/finances/ordres/${o.id}`} className="font-mono font-semibold hover:underline">{o.number}</Link>
                    <span className="block text-xs text-muted">{dateFr(o.createdAt)}</span>
                  </td>
                  <td>
                    <p className="font-medium">{o.beneficiary}</p>
                    <p className="max-w-md truncate text-xs text-muted">{o.purpose}</p>
                  </td>
                  <td className="font-semibold tabular-nums">{fcfa(o.amount)}</td>
                  <td><StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

async function Budget({ canWrite, startMonth }: { canWrite: boolean; startMonth: number }) {
  const list = await db.select().from(budgets).orderBy(desc(budgets.fiscalYear));
  const now = new Date();
  const y = now.getMonth() + 1 >= startMonth ? now.getFullYear() : now.getFullYear() - 1;
  const suggested = `${y + (list.some((b) => b.fiscalYear === `${y}-${y + 1}`) ? 1 : 0)}-${y + 1 + (list.some((b) => b.fiscalYear === `${y}-${y + 1}`) ? 1 : 0)}`;
  const b = list[0];
  if (!b) {
    return (
      <Card>
        <CardHeader title="Aucun budget" description="Le BEX prépare le budget, l'AG le vote, le BEX l'exécute (art. 13 des statuts)." />
        {canWrite ? <CardBody className="max-w-md"><BudgetForm suggested={suggested} /></CardBody> : null}
      </Card>
    );
  }
  const lines = await db.select().from(budgetLines).where(eq(budgetLines.budgetId, b.id));
  const from = `${b.fiscalYear.slice(0, 4)}-${String(startMonth).padStart(2, "0")}-01`;
  const to = `${b.fiscalYear.slice(5)}-${String(startMonth).padStart(2, "0")}-01`;
  const actuals = await db
    .select({ direction: transactions.direction, category: transactions.category, total: sql<number>`sum(${transactions.amount})::int` })
    .from(transactions)
    .where(and(gte(transactions.date, from), sql`${transactions.date} < ${to}`))
    .groupBy(transactions.direction, transactions.category);
  const actual = (d: string, c: string) => actuals.find((a) => a.direction === d && a.category === c)?.total ?? 0;
  const section = (dir: "RECETTE" | "DEPENSE") => {
    const ls = lines.filter((l) => l.direction === dir);
    return (
      <div>
        <h3 className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">{dir === "RECETTE" ? "Recettes" : "Dépenses"}</h3>
        <ul className="space-y-3">
          {ls.map((l) => {
            const a = actual(dir, l.category);
            return (
              <li key={l.id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-medium">{l.label}</span>
                  <span className="tabular-nums">{fcfa(a)} / {fcfa(l.plannedAmount)}</span>
                </div>
                <ProgressBar label={`Réalisé : ${l.label}`} value={a} max={l.plannedAmount} tone={dir === "RECETTE" ? "bg-teal-500" : a > l.plannedAmount ? "bg-red-500" : "bg-accent-500"} />
              </li>
            );
          })}
          {ls.length === 0 ? <li className="text-sm text-muted">Aucune ligne.</li> : null}
        </ul>
      </div>
    );
  };
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title={b.label}
          description={b.status === "VOTE" ? `Voté en AG le ${dateFr(b.votedAt)} · réalisé calculé depuis le journal de caisse` : "Projet de budget, à faire voter en Assemblée générale"}
          actions={<StatusBadge status={b.status} label={b.status === "VOTE" ? "Voté" : b.status === "PROJET" ? "Projet" : "Clôturé"} />}
        />
        <CardBody className="grid gap-8 lg:grid-cols-2">
          {section("RECETTE")}
          {section("DEPENSE")}
        </CardBody>
      </Card>
      {canWrite && b.status === "PROJET" ? (
        <Card>
          <CardHeader title="Préparer le budget" />
          <CardBody className="space-y-6">
            <BudgetLineForm budgetId={b.id} />
            <div className="border-t border-border pt-5">
              <VoteBudgetForm id={b.id} today={todayIso()} />
            </div>
          </CardBody>
        </Card>
      ) : null}
      {canWrite && b.status !== "PROJET" ? (
        <Card>
          <CardHeader title="Exercice suivant" />
          <CardBody className="max-w-md"><BudgetForm suggested={suggested} /></CardBody>
        </Card>
      ) : null}
    </div>
  );
}

async function Summary() {
  const rows = await db
    .select({ direction: transactions.direction, category: transactions.category, total: sql<number>`sum(${transactions.amount})::int`, n: sql<number>`count(*)::int` })
    .from(transactions)
    .groupBy(transactions.direction, transactions.category)
    .orderBy(transactions.direction);
  const sum = (d: string) => rows.filter((r) => r.direction === d).reduce((a, r) => a + r.total, 0);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {(["RECETTE", "DEPENSE"] as const).map((d) => (
        <Card key={d}>
          <CardHeader title={d === "RECETTE" ? "Recettes" : "Dépenses"} description={`Total : ${fcfa(sum(d))}`} />
          <ul className="divide-y divide-border">
            {rows.filter((r) => r.direction === d).map((r) => (
              <li key={r.category} className="flex items-center justify-between px-5 py-3 text-sm">
                <span>
                  {TX_CATEGORY_LABELS[r.category]} <span className="text-xs text-muted">({r.n} écritures)</span>
                </span>
                <span className="font-semibold tabular-nums">{fcfa(r.total)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
