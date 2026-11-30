import Link from "next/link";
import { and, asc, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import {
  AlarmClock, ArrowRight, Banknote, CalendarDays, CheckCircle2, CircleAlert, FileSignature, HeartHandshake, Users, Vote, Wallet,
} from "lucide-react";
import { db } from "@/db";
import { assistanceRequests, decisions, elections, meetings, members, paymentOrders, transactions } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { activeMembersWithStanding, standingOf } from "@/lib/standing";
import { Alert, Card, CardBody, CardHeader, PageHeader, StatCard } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { BarChart, Donut } from "@/components/ui/charts";
import { ASSISTANCE_STATUS_LABELS, ASSISTANCE_TYPE_LABELS, DECISION_STATUS_LABELS, MEETING_TYPE_LABELS, dateFr, dateTimeFr, fcfa, periodLabel } from "@/lib/format";
import { addMonths } from "@/lib/business";
import { currentPeriod } from "@/lib/format";
import { nowMs } from "@/lib/time";

export const metadata = { title: "Tableau de bord" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ refus?: string }> }) {
  const user = await requireUser();
  const { refus } = await searchParams;
  const bureau = hasPermission(user, "bureau:access");

  const [standing, nextMeetings, openElections] = await Promise.all([
    user.memberId ? standingOf(user.memberId) : null,
    db
      .select()
      .from(meetings)
      .where(and(gte(meetings.scheduledAt, new Date(nowMs() - 3 * 3600000)), eq(meetings.status, "PLANIFIEE"), bureau ? undefined : inArray(meetings.type, ["AG_ORDINAIRE", "AG_EXTRAORDINAIRE"])))
      .orderBy(asc(meetings.scheduledAt))
      .limit(3),
    db.select({ id: elections.id, title: elections.title, endsAt: elections.endsAt }).from(elections).where(eq(elections.status, "OUVERTE")),
  ]);

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description={bureau ? "Vue d'ensemble de l'association : membres, caisse, dossiers en cours." : "Votre situation et l'actualité de l'association."}
      />
      {refus ? (
        <Alert tone="warning" className="mb-6">
          Cette page est réservée à d&apos;autres fonctions du Bureau. Vous avez été redirigé vers le tableau de bord.
        </Alert>
      ) : null}

      {openElections.length ? (
        <Link href={`/espace/elections/${openElections[0].id}`} className="mb-6 flex items-center gap-4 rounded-2xl border border-teal-500/40 bg-cyan-50 p-4 transition hover:border-teal-500 dark:bg-cyan-950/30">
          <div className="rounded-xl bg-teal-500 p-2.5 text-white">
            <Vote className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Vote en cours : {openElections[0].title}</p>
            <p className="text-sm text-muted">Clôture le {dateTimeFr(openElections[0].endsAt)}</p>
          </div>
          <ArrowRight className="size-5 text-teal-600" />
        </Link>
      ) : null}

      {standing ? (
        <Card className="mb-6">
          <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {standing.inGoodStanding ? (
                <CheckCircle2 className="size-10 shrink-0 text-emerald-500" />
              ) : (
                <CircleAlert className="size-10 shrink-0 text-amber-500" />
              )}
              <div>
                <p className="text-lg font-bold">{standing.inGoodStanding ? "Vous êtes en règle" : "Votre situation est à régulariser"}</p>
                <p className="text-sm text-muted">
                  {standing.expected > 0 ? `${standing.paid} cotisation(s) payée(s) sur ${standing.expected} exigible(s).` : "Catégorie non soumise à la cotisation mensuelle."}
                  {standing.reasons.length ? ` ${standing.reasons.join(" · ")}.` : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/espace/profil" variant="outline">
                Mes cotisations
              </ButtonLink>
              <ButtonLink href="/espace/profil?onglet=carte">Ma carte de membre</ButtonLink>
            </div>
          </CardBody>
        </Card>
      ) : null}

      {bureau ? <BureauOverview canFinance={hasPermission(user, "finance:read")} /> : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Prochaines réunions" actions={<Link href="/espace/reunions" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Toutes</Link>} />
          <ul className="divide-y divide-border">
            {nextMeetings.length === 0 ? <li className="px-5 py-6 text-sm text-muted">Aucune réunion planifiée.</li> : null}
            {nextMeetings.map((m) => (
              <li key={m.id}>
                <Link href={`/espace/reunions/${m.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-2/60">
                  <CalendarDays className="size-5 shrink-0 text-accent-500" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.title}</p>
                    <p className="text-xs text-muted">
                      {MEETING_TYPE_LABELS[m.type]} · {dateTimeFr(m.scheduledAt)} · {m.location}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        {bureau ? <FollowUps /> : <MemberShortcuts />}
      </div>
    </>
  );
}

async function BureauOverview({ canFinance }: { canFinance: boolean }) {
  const now = currentPeriod();
  const from = addMonths(now, -5);
  const [list, [balance], monthly, openAssist, [toSign]] = await Promise.all([
    activeMembersWithStanding(),
    db
      .select({
        total: sql<number>`coalesce(sum(case when ${transactions.direction} = 'RECETTE' then ${transactions.amount} else -${transactions.amount} end),0)::int`,
      })
      .from(transactions),
    db
      .select({
        period: sql<string>`to_char(${transactions.date}, 'YYYY-MM')`,
        direction: transactions.direction,
        total: sql<number>`sum(${transactions.amount})::int`,
      })
      .from(transactions)
      .where(gte(transactions.date, `${from}-01`))
      .groupBy(sql`1`, transactions.direction),
    db
      .select({
        id: assistanceRequests.id,
        reference: assistanceRequests.reference,
        type: assistanceRequests.type,
        status: assistanceRequests.status,
        dueAt: assistanceRequests.dueAt,
        firstName: members.firstName,
        lastName: members.lastName,
      })
      .from(assistanceRequests)
      .innerJoin(members, eq(members.id, assistanceRequests.memberId))
      .where(inArray(assistanceRequests.status, ["SOUMIS", "EN_ETUDE"]))
      .orderBy(asc(assistanceRequests.dueAt)),
    db.select({ n: count() }).from(paymentOrders).where(eq(paymentOrders.status, "SOUMIS")),
  ]);
  const ordinary = list.filter((m) => m.status === "ACTIF");
  const good = ordinary.filter((m) => m.standing.inGoodStanding).length;
  const months = Array.from({ length: 6 }, (_, i) => addMonths(from, i));
  const get = (p: string, d: string) => monthly.find((r) => r.period === p && r.direction === d)?.total ?? 0;
  const monthIn = get(now, "RECETTE");
  const overdue = openAssist.filter((a) => a.dueAt.getTime() < nowMs()).length;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Membres actifs" value={ordinary.length} hint={`${good} en règle`} icon={<Users className="size-5" />} />
        {canFinance ? <StatCard label="Solde de caisse" value={fcfa(balance.total)} hint="Recettes moins dépenses enregistrées" icon={<Wallet className="size-5" />} tone="green" /> : null}
        {canFinance ? <StatCard label={`Recettes de ${periodLabel(now, true)}`} value={fcfa(monthIn)} icon={<Banknote className="size-5" />} tone="teal" /> : null}
        <StatCard
          label="Assistances en cours"
          value={openAssist.length}
          hint={overdue ? `${overdue} au-delà de 48 h ouvrables` : "Toutes dans les délais"}
          icon={<HeartHandshake className="size-5" />}
          tone={overdue ? "red" : "accent"}
        />
        {!canFinance ? <StatCard label="Ordres de paiement à signer" value={toSign.n} icon={<FileSignature className="size-5" />} tone="accent" /> : null}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {canFinance ? (
          <Card>
            <CardHeader title="Recettes et dépenses" description="Six derniers mois" actions={<Link href="/espace/finances" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">Trésorerie</Link>} />
            <CardBody>
              <BarChart
                data={months.map((p) => ({ label: periodLabel(p), values: [get(p, "RECETTE"), get(p, "DEPENSE")] }))}
                series={[
                  { name: "Recettes", color: "#2bb3c0" },
                  { name: "Dépenses", color: "#e8692a" },
                ]}
              />
            </CardBody>
          </Card>
        ) : null}
        <Card>
          <CardHeader title="Membres en règle" description="Cotisations et amendes à jour" />
          <CardBody className="space-y-5">
            <Donut value={good} total={ordinary.length} label="des membres actifs" />
            <ButtonLink href="/espace/cotisations?filtre=retard" variant="outline" size="sm">
              Voir les membres en retard
            </ButtonLink>
          </CardBody>
        </Card>
      </div>

      {openAssist.length ? (
        <Card className="mt-6">
          <CardHeader title="Dossiers d'assistance à traiter" description="Réponse due sous 48 heures ouvrables (art. 12 RI)" />
          <ul className="divide-y divide-border">
            {openAssist.map((a) => {
              const late = a.dueAt.getTime() < nowMs();
              return (
                <li key={a.id}>
                  <Link href={`/espace/assistances/${a.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-surface-2/60">
                    <AlarmClock className={late ? "size-5 text-red-500" : "size-5 text-amber-500"} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {a.reference} · {a.firstName} {a.lastName}
                      </p>
                      <p className="text-xs text-muted">
                        {ASSISTANCE_TYPE_LABELS[a.type]} · échéance {dateTimeFr(a.dueAt)}
                      </p>
                    </div>
                    {late ? <Badge tone="red">Délai dépassé</Badge> : null}
                    <StatusBadge status={a.status} label={ASSISTANCE_STATUS_LABELS[a.status]} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}
    </>
  );
}

async function FollowUps() {
  const rows = await db
    .select({ id: decisions.id, text: decisions.text, status: decisions.status, dueDate: decisions.dueDate, meetingId: decisions.meetingId, firstName: members.firstName, lastName: members.lastName })
    .from(decisions)
    .leftJoin(members, eq(members.id, decisions.responsibleId))
    .where(inArray(decisions.status, ["A_FAIRE", "EN_COURS"]))
    .orderBy(asc(decisions.dueDate))
    .limit(6);
  return (
    <Card>
      <CardHeader title="Suivi des décisions" description="Article 13 des statuts : le BEX veille à l'application des décisions" />
      <ul className="divide-y divide-border">
        {rows.length === 0 ? <li className="px-5 py-6 text-sm text-muted">Aucune décision en attente.</li> : null}
        {rows.map((d) => (
          <li key={d.id} className="px-5 py-3.5">
            <Link href={d.meetingId ? `/espace/reunions/${d.meetingId}` : "/espace/reunions"} className="block">
              <p className="text-sm font-medium">{d.text}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                <StatusBadge status={d.status} label={DECISION_STATUS_LABELS[d.status]} />
                {d.firstName ? `${d.firstName} ${d.lastName}` : "Sans responsable"} · {d.dueDate ? `échéance ${dateFr(d.dueDate)}` : "sans échéance"}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

async function MemberShortcuts() {
  const latest = await db.select().from(meetings).where(eq(meetings.status, "TENUE")).orderBy(desc(meetings.scheduledAt)).limit(1);
  return (
    <Card>
      <CardHeader title="Raccourcis" />
      <CardBody className="grid gap-3 sm:grid-cols-2">
        <ButtonLink href="/espace/assistances/nouvelle" variant="accent">
          <HeartHandshake className="size-4" /> Demander une assistance
        </ButtonLink>
        <ButtonLink href="/espace/profil?onglet=declarer" variant="outline">
          <Wallet className="size-4" /> Déclarer un paiement
        </ButtonLink>
        <ButtonLink href="/espace/documents" variant="outline">
          Documents de l&apos;association
        </ButtonLink>
        {latest[0] ? (
          <ButtonLink href={`/espace/reunions/${latest[0].id}`} variant="outline">
            Dernier compte rendu
          </ButtonLink>
        ) : null}
      </CardBody>
    </Card>
  );
}
