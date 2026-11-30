import Image from "next/image";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { assistanceRequests, members, payments, transactions } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { activeMembersWithStanding } from "@/lib/standing";
import { getSettings } from "@/lib/settings";
import { addMonths } from "@/lib/business";
import { ASSISTANCE_STATUS_LABELS, ASSISTANCE_TYPE_LABELS, CATEGORY_LABELS, TX_CATEGORY_LABELS, currentPeriod, dateFr, dateTimeFr, fcfa, periodLabel, todayIso } from "@/lib/format";
import { Card, CardBody, PageHeader } from "@/components/ui/card";
import { Tabs } from "@/components/ui/filters";
import { PrintButton } from "@/components/print-button";

export const metadata = { title: "Rapports" };

const REPORTS = [
  { key: "cotisations", label: "Bilan mensuel des cotisations" },
  { key: "en-regle", label: "Membres en règle (liste d'émargement)" },
  { key: "financier", label: "État financier trimestriel" },
  { key: "assistances", label: "Assistances de l'exercice" },
];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission("reports:read");
  const sp = await searchParams;
  const tab = REPORTS.some((r) => r.key === sp.onglet) ? sp.onglet! : "cotisations";
  const s = await getSettings();
  const title = REPORTS.find((r) => r.key === tab)!.label;
  return (
    <>
      <PageHeader title="Rapports" description="Documents prêts à imprimer ou à enregistrer en PDF pour l'AG, le Président d'honneur et les commissaires aux comptes." actions={<PrintButton label="Imprimer / PDF" />} />
      <Tabs base="/espace/rapports" active={tab} tabs={REPORTS} />
      <Card>
        <CardBody>
          <div className="mb-6 flex items-center gap-4 border-b-2 border-accent-500 pb-4">
            <Image src="/brand/logo.png" alt="" width={56} height={56} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-extrabold">{s.association.acronym} · {title}</p>
              <p className="text-xs text-muted">{s.association.name} · {s.association.city}</p>
            </div>
            <p className="text-right text-xs text-muted">Édité le<br />{dateTimeFr(new Date())}</p>
          </div>
          {tab === "cotisations" ? <DuesReport period={/^\d{4}-\d{2}$/.test(sp.mois ?? "") ? sp.mois! : currentPeriod()} amount={s.dues.monthlyAmount} /> : null}
          {tab === "en-regle" ? <GoodStandingReport /> : null}
          {tab === "financier" ? <FinanceReport quarter={sp.trimestre} /> : null}
          {tab === "assistances" ? <AssistanceReport startMonth={s.dues.fiscalYearStartMonth} /> : null}
          <div className="mt-12 hidden grid-cols-3 gap-6 text-center text-xs print:grid">
            <p>Le Trésorier</p>
            <p>Le Secrétaire général</p>
            <p>Le Président exécutif</p>
          </div>
        </CardBody>
      </Card>
    </>
  );
}

async function DuesReport({ period, amount }: { period: string; amount: number }) {
  const list = (await activeMembersWithStanding()).filter((m) => m.category === "ORDINAIRE" && m.status === "ACTIF" && m.joinDate.slice(0, 7) <= period);
  const paid = await db
    .select({ memberId: payments.memberId, paidAt: payments.paidAt, amount: payments.amount })
    .from(payments)
    .where(and(eq(payments.type, "COTISATION"), eq(payments.status, "VALIDE"), eq(payments.period, period)));
  const paidSet = new Map(paid.map((p) => [p.memberId, p]));
  const ok = list.filter((m) => paidSet.has(m.id));
  const ko = list.filter((m) => !paidSet.has(m.id));
  const total = paid.reduce((a, p) => a + p.amount, 0);
  return (
    <div className="space-y-6 text-sm">
      <form method="get" className="no-print flex items-end gap-3">
        <input type="hidden" name="onglet" value="cotisations" />
        <label>
          <span className="label">Mois</span>
          <input type="month" name="mois" defaultValue={period} className="input" />
        </label>
        <button className="h-10 rounded-xl bg-brand-800 px-4 font-semibold text-white">Afficher</button>
      </form>
      <p>
        Mois de <strong>{periodLabel(period, true)}</strong> · cotisation de {fcfa(amount)} · <strong>{ok.length}</strong> membre(s) à jour sur {list.length} · encaissé <strong>{fcfa(total)}</strong> sur {fcfa(list.length * amount)} attendus ({list.length ? Math.round((ok.length / list.length) * 100) : 0} %).
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-2 font-bold">Ont cotisé ({ok.length})</h3>
          <ol className="list-decimal space-y-0.5 pl-5">{ok.map((m) => <li key={m.id}>{m.lastName} {m.firstName} <span className="text-muted">· {dateFr(paidSet.get(m.id)!.paidAt)}</span></li>)}</ol>
        </div>
        <div>
          <h3 className="mb-2 font-bold">N&apos;ont pas cotisé ({ko.length})</h3>
          <ol className="list-decimal space-y-0.5 pl-5">{ko.map((m) => <li key={m.id}>{m.lastName} {m.firstName} <span className="text-muted">· {m.phone ?? ""}</span></li>)}</ol>
        </div>
      </div>
    </div>
  );
}

async function GoodStandingReport() {
  const list = (await activeMembersWithStanding()).filter((m) => m.status === "ACTIF" && m.category !== "SYMPATHISANT");
  const ok = list.filter((m) => m.standing.inGoodStanding);
  return (
    <div className="text-sm">
      <p className="mb-4">L&apos;Assemblée générale réunit les membres en règle (art. 9 des statuts) : <strong>{ok.length}</strong> membre(s) au {dateFr(todayIso(), { day: "numeric", month: "long", year: "numeric" })}.</p>
      <table className="table-base">
        <thead><tr><th>N°</th><th>Matricule</th><th>Nom et prénom(s)</th><th>Catégorie</th><th className="w-40">Émargement</th></tr></thead>
        <tbody>
          {ok.map((m, i) => (
            <tr key={m.id}><td>{i + 1}</td><td className="font-mono text-xs">{m.matricule}</td><td>{m.lastName} {m.firstName}</td><td>{CATEGORY_LABELS[m.category]}</td><td /></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function FinanceReport({ quarter }: { quarter?: string }) {
  const now = currentPeriod();
  const q = /^\d{4}-T[1-4]$/.test(quarter ?? "") ? quarter! : `${now.slice(0, 4)}-T${Math.ceil(Number(now.slice(5)) / 3)}`;
  const y = Number(q.slice(0, 4));
  const n = Number(q.slice(-1));
  const from = `${y}-${String((n - 1) * 3 + 1).padStart(2, "0")}-01`;
  const to = `${addMonths(`${y}-${String(n * 3).padStart(2, "0")}`, 1)}-01`;
  const [[opening], rows] = await Promise.all([
    db.select({ v: sql<number>`coalesce(sum(case when ${transactions.direction}='RECETTE' then ${transactions.amount} else -${transactions.amount} end),0)::int` }).from(transactions).where(lt(transactions.date, from)),
    db
      .select({ direction: transactions.direction, category: transactions.category, total: sql<number>`sum(${transactions.amount})::int` })
      .from(transactions)
      .where(and(gte(transactions.date, from), lt(transactions.date, to)))
      .groupBy(transactions.direction, transactions.category)
      .orderBy(asc(transactions.category)),
  ]);
  const inflow = rows.filter((r) => r.direction === "RECETTE").reduce((a, r) => a + r.total, 0);
  const outflow = rows.filter((r) => r.direction === "DEPENSE").reduce((a, r) => a + r.total, 0);
  const quarters = [0, 1, 2, 3, 4, 5].map((k) => {
    const yy = y - Math.floor((4 - n + k) / 4);
    const qq = ((n - 1 - k) % 4 + 4) % 4 + 1;
    return `${yy}-T${qq}`;
  });
  return (
    <div className="space-y-6 text-sm">
      <form method="get" className="no-print flex items-end gap-3">
        <input type="hidden" name="onglet" value="financier" />
        <label>
          <span className="label">Trimestre</span>
          <select name="trimestre" defaultValue={q} className="input">{quarters.map((x) => <option key={x} value={x}>{x.replace("-T", " · trimestre ")}</option>)}</select>
        </label>
        <button className="h-10 rounded-xl bg-brand-800 px-4 font-semibold text-white">Afficher</button>
      </form>
      <p>Période du {dateFr(from)} au {dateFr(new Date(new Date(`${to}T12:00:00Z`).getTime() - 86400000))}. Base du rapport trimestriel des commissaires aux comptes (art. 9 RI), en trois exemplaires : Président, Président d&apos;honneur, affichage en AG.</p>
      <table className="table-base">
        <tbody>
          <tr className="font-semibold"><td>Solde en début de période</td><td className="text-right tabular-nums">{fcfa(opening.v)}</td></tr>
          {rows.filter((r) => r.direction === "RECETTE").map((r) => <tr key={`r${r.category}`}><td className="pl-8">+ {TX_CATEGORY_LABELS[r.category]}</td><td className="text-right tabular-nums">{fcfa(r.total)}</td></tr>)}
          <tr className="font-semibold"><td>Total des recettes</td><td className="text-right tabular-nums">{fcfa(inflow)}</td></tr>
          {rows.filter((r) => r.direction === "DEPENSE").map((r) => <tr key={`d${r.category}`}><td className="pl-8">− {TX_CATEGORY_LABELS[r.category]}</td><td className="text-right tabular-nums">{fcfa(r.total)}</td></tr>)}
          <tr className="font-semibold"><td>Total des dépenses</td><td className="text-right tabular-nums">{fcfa(outflow)}</td></tr>
          <tr className="bg-surface-2 text-base font-extrabold"><td>Solde en fin de période</td><td className="text-right tabular-nums">{fcfa(opening.v + inflow - outflow)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

async function AssistanceReport({ startMonth }: { startMonth: number }) {
  const now = new Date();
  const y = now.getMonth() + 1 >= startMonth ? now.getFullYear() : now.getFullYear() - 1;
  const from = new Date(`${y}-${String(startMonth).padStart(2, "0")}-01T00:00:00Z`);
  const rows = await db
    .select({ a: assistanceRequests, first: members.firstName, last: members.lastName })
    .from(assistanceRequests)
    .innerJoin(members, eq(members.id, assistanceRequests.memberId))
    .where(gte(assistanceRequests.submittedAt, from))
    .orderBy(asc(assistanceRequests.submittedAt));
  const decided = rows.filter((r) => r.a.decidedAt);
  const onTime = decided.filter((r) => r.a.decidedAt! <= r.a.dueAt).length;
  const paid = rows.filter((r) => r.a.status === "VERSE").reduce((a, r) => a + (r.a.amountApproved ?? 0), 0);
  return (
    <div className="space-y-4 text-sm">
      <p>Exercice {y}-{y + 1} : <strong>{rows.length}</strong> dossier(s), <strong>{fcfa(paid)}</strong> versés. Délai de 48 h ouvrables respecté pour <strong>{onTime}</strong> décision(s) sur {decided.length}.</p>
      <table className="table-base">
        <thead><tr><th>Réf.</th><th>Membre</th><th>Événement</th><th>Déposé</th><th>État</th><th className="text-right">Montant</th></tr></thead>
        <tbody>
          {rows.map(({ a, first, last }) => (
            <tr key={a.id}><td className="font-mono text-xs">{a.reference}</td><td>{first} {last}</td><td>{ASSISTANCE_TYPE_LABELS[a.type]}</td><td>{dateFr(a.submittedAt)}</td><td>{ASSISTANCE_STATUS_LABELS[a.status]}</td><td className="text-right tabular-nums">{a.amountApproved ? fcfa(a.amountApproved) : "—"}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
