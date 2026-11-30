import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assistanceRequests, familyMembers, members, payments } from "@/db/schema";
import { requireUser } from "@/lib/auth/dal";
import { standingOf } from "@/lib/standing";
import { getSettings } from "@/lib/settings";
import { expectedPeriods, seniorityYears } from "@/lib/business";
import {
  ASSISTANCE_STATUS_LABELS, ASSISTANCE_TYPE_LABELS, CATEGORY_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, PAYMENT_TYPE_LABELS,
  RELATION_LABELS, currentPeriod, dateFr, fcfa, periodLabel, todayIso,
} from "@/lib/format";
import { Alert, Card, CardBody, CardHeader, DescList, PageHeader, StatCard } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Tabs } from "@/components/ui/filters";
import { MemberCard, fiscalYearLabel } from "@/components/member-card";
import { PrintButton } from "@/components/print-button";
import { DeclareForm } from "./declare-form";
import { appUrl } from "@/lib/app-url";

export const metadata = { title: "Mon espace membre" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const user = await requireUser();
  if (!user.memberId) redirect("/espace");
  const { onglet = "resume" } = await searchParams;
  const [[m], standing, s] = await Promise.all([db.select().from(members).where(eq(members.id, user.memberId)), standingOf(user.memberId), getSettings()]);
  if (!m || !standing) redirect("/espace");
  const years = seniorityYears(m.joinDate);

  return (
    <>
      <PageHeader title={`${m.firstName} ${m.lastName}`} description={`${m.matricule} · ${CATEGORY_LABELS[m.category]} · membre depuis ${dateFr(m.joinDate, { month: "long", year: "numeric", day: undefined })}`} />
      <Tabs
        base="/espace/profil"
        active={onglet}
        tabs={[
          { key: "resume", label: "Ma situation" },
          { key: "paiements", label: "Mes paiements" },
          { key: "declarer", label: "Déclarer un paiement" },
          { key: "carte", label: "Ma carte" },
          { key: "famille", label: "Ma fiche" },
        ]}
      />

      {onglet === "resume" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Situation" value={standing.inGoodStanding ? "En règle" : "À régulariser"} tone={standing.inGoodStanding ? "green" : "red"} hint={standing.reasons.join(" · ") || undefined} />
            <StatCard label="Cotisations payées" value={`${standing.paid} / ${standing.expected}`} />
            <StatCard label="Arriérés" value={fcfa(standing.arrearsAmount + standing.unpaidFines)} tone={standing.arrearsAmount ? "red" : "teal"} />
            <StatCard label="Ancienneté" value={`${years} an${years > 1 ? "s" : ""}`} hint="Détermine le montant des assistances" tone="accent" />
          </div>
          {!standing.inGoodStanding ? (
            <Alert tone="warning" className="mt-6" title="Pourquoi être en règle ?">
              Seuls les membres en règle votent en Assemblée générale (art. 9 des statuts) et reçoivent l&apos;assistance prévue par le
              règlement intérieur (art. 12). Réglez auprès du Trésorier ou déclarez un paiement Mobile Money.
            </Alert>
          ) : null}
          <MyGrid joinDate={m.joinDate} leftDate={m.leftDate} category={m.category} startPeriod={s.dues.startPeriod} memberId={m.id} />
          <MyAssistances memberId={m.id} />
        </>
      ) : null}

      {onglet === "paiements" ? <MyPayments memberId={m.id} /> : null}

      {onglet === "declarer" ? (
        <Card>
          <CardHeader title="Déclarer un paiement Mobile Money ou un virement" description="Le Trésorier rapproche la référence avec le relevé puis valide : votre reçu apparaît alors dans « Mes paiements »." />
          <CardBody>
            <DeclareForm today={todayIso()} monthlyAmount={s.dues.monthlyAmount} firstUnpaid={standing.unpaidPeriods[0]} />
          </CardBody>
        </Card>
      ) : null}

      {onglet === "carte" ? (
        <div className="space-y-4">
          <div className="no-print flex justify-end">
            <PrintButton label="Imprimer ma carte" />
          </div>
          <MemberCard member={m} appUrl={appUrl()} fiscalYear={fiscalYearLabel(s.dues.fiscalYearStartMonth)} inGoodStanding={standing.inGoodStanding} />
        </div>
      ) : null}

      {onglet === "famille" ? <MyFile memberId={m.id} member={m} /> : null}
    </>
  );
}

async function MyGrid({ joinDate, leftDate, category, startPeriod, memberId }: { joinDate: string; leftDate: string | null; category: string; startPeriod: string; memberId: string }) {
  if (category !== "ORDINAIRE") return null;
  const rows = await db.select({ period: payments.period, status: payments.status }).from(payments).where(and(eq(payments.memberId, memberId), eq(payments.type, "COTISATION")));
  const map = new Map(rows.map((r) => [r.period, r.status]));
  const periods = expectedPeriods({ joinDate, leftDate, startPeriod, current: currentPeriod() }).slice(-12);
  return (
    <Card className="mt-6">
      <CardHeader title="Mes 12 derniers mois" />
      <CardBody>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          {periods.map((p) => {
            const st = map.get(p);
            const cls =
              st === "VALIDE"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                : st === "EN_ATTENTE"
                  ? "bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                  : "bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-300";
            return (
              <li key={p} className={`rounded-lg px-2 py-2 text-center text-xs font-semibold ${cls}`}>
                {periodLabel(p)}
                <span className="block text-[10px] font-normal">{st === "VALIDE" ? "payé" : st === "EN_ATTENTE" ? "en attente" : "dû"}</span>
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}

async function MyAssistances({ memberId }: { memberId: string }) {
  const rows = await db.select().from(assistanceRequests).where(eq(assistanceRequests.memberId, memberId)).orderBy(desc(assistanceRequests.submittedAt)).limit(5);
  return (
    <Card className="mt-6">
      <CardHeader title="Mes demandes d'assistance" actions={<ButtonLink href="/espace/assistances/nouvelle" size="sm" variant="accent">Nouvelle demande</ButtonLink>} />
      <ul className="divide-y divide-border">
        {rows.length === 0 ? <li className="px-5 py-5 text-sm text-muted">Aucune demande.</li> : null}
        {rows.map((a) => (
          <li key={a.id}>
            <Link href={`/espace/assistances/${a.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{ASSISTANCE_TYPE_LABELS[a.type]}</p>
                <p className="text-xs text-muted">{a.reference} · {dateFr(a.submittedAt)}</p>
              </div>
              <StatusBadge status={a.status} label={ASSISTANCE_STATUS_LABELS[a.status]} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

async function MyPayments({ memberId }: { memberId: string }) {
  const rows = await db.select().from(payments).where(eq(payments.memberId, memberId)).orderBy(desc(payments.paidAt), desc(payments.period));
  return (
    <Card>
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>Date</th>
              <th>Objet</th>
              <th className="hidden sm:table-cell">Mode</th>
              <th>Montant</th>
              <th>État</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center text-muted">Aucun paiement.</td>
              </tr>
            ) : null}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{dateFr(r.paidAt)}</td>
                <td>
                  {PAYMENT_TYPE_LABELS[r.type]} {r.period ? <span className="text-muted">· {periodLabel(r.period)}</span> : null}
                </td>
                <td className="hidden sm:table-cell">{PAYMENT_METHOD_LABELS[r.method]}</td>
                <td className="font-semibold tabular-nums">{fcfa(r.amount)}</td>
                <td>
                  <StatusBadge status={r.status} label={PAYMENT_STATUS_LABELS[r.status]} />
                </td>
                <td className="text-right">
                  {r.status === "VALIDE" ? (
                    <Link href={`/espace/recus/${r.id}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                      Reçu
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

async function MyFile({ memberId, member }: { memberId: string; member: typeof members.$inferSelect }) {
  const fam = await db.select().from(familyMembers).where(eq(familyMembers.memberId, memberId));
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Mes informations" description="Pour toute correction, adressez-vous au Secrétariat général." />
        <CardBody>
          <DescList
            items={[
              { label: "Téléphone", value: member.phone },
              { label: "E-mail", value: member.email },
              { label: "Fonction", value: member.collegeFunction },
              { label: "Date d'entrée", value: dateFr(member.joinDate) },
              { label: "Adresse", value: member.address },
              { label: "Personne à prévenir", value: member.emergencyContact },
            ]}
          />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Mes ayants droit déclarés" />
        <ul className="divide-y divide-border text-sm">
          {fam.length === 0 ? <li className="px-5 py-5 text-muted">Aucun ayant droit déclaré. Déclarez votre conjoint, vos enfants et vos parents au Secrétariat.</li> : null}
          {fam.map((f) => (
            <li key={f.id} className="flex justify-between px-5 py-3">
              <span className="font-medium">{f.fullName}</span>
              <span className="text-muted">{RELATION_LABELS[f.relation]}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
