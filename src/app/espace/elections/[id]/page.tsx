import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { CheckCircle2, Lock } from "lucide-react";
import { db } from "@/db";
import { electionBallots, electionCandidates, electionVoters, elections, members } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { standingOf } from "@/lib/standing";
import { memberOptions } from "@/lib/options";
import { POSITION_LABELS, dateTimeFr } from "@/lib/format";
import { Alert, Card, CardBody, CardHeader, PageHeader, StatCard } from "@/components/ui/card";
import { InlineAction } from "@/components/ui/form";
import { ProgressBar } from "@/components/ui/charts";
import { BallotForm, CandidateForm } from "../election-forms";
import { setElectionStatusAction } from "../actions";
import { nowMs } from "@/lib/time";

export const metadata = { title: "Scrutin" };

export default async function ElectionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [e] = await db.select().from(elections).where(eq(elections.id, id));
  const manage = hasPermission(user, "elections:manage");
  if (!e || (e.status === "BROUILLON" && !manage)) notFound();
  const [cands, [voters], [voted], standing] = await Promise.all([
    db.select({ id: electionCandidates.id, statement: electionCandidates.statement, first: members.firstName, last: members.lastName }).from(electionCandidates).innerJoin(members, eq(members.id, electionCandidates.memberId)).where(eq(electionCandidates.electionId, id)),
    db.select({ n: count() }).from(electionVoters).where(eq(electionVoters.electionId, id)),
    db.select({ n: count() }).from(electionVoters).where(and(eq(electionVoters.electionId, id), eq(electionVoters.userId, user.id))),
    user.memberId ? standingOf(user.memberId) : null,
  ]);
  const closed = e.status === "CLOTUREE";
  const results = closed
    ? await db.select({ candidateId: electionBallots.candidateId, n: sql<number>`count(*)::int` }).from(electionBallots).where(eq(electionBallots.electionId, id)).groupBy(electionBallots.candidateId)
    : [];
  const blank = closed ? (await db.select({ n: count() }).from(electionBallots).where(and(eq(electionBallots.electionId, id), isNull(electionBallots.candidateId))))[0].n : 0;
  const total = results.reduce((a, r) => a + r.n, 0);
  const now = nowMs();
  const inWindow = e.status === "OUVERTE" && now >= e.startsAt.getTime() && now <= e.endsAt.getTime();
  const eligible = Boolean(user.memberId) && (!e.onlyInGoodStanding || standing?.inGoodStanding);
  const sorted = cands.map((c) => ({ ...c, votes: results.find((r) => r.candidateId === c.id)?.n ?? 0 })).sort((a, b) => b.votes - a.votes);

  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/espace/elections" className="hover:underline">Élections</Link>}
        title={e.title}
        description={`${e.position ? `${POSITION_LABELS[e.position]} · ` : ""}du ${dateTimeFr(e.startsAt)} au ${dateTimeFr(e.endsAt)}`}
        actions={
          manage ? (
            e.status === "BROUILLON" ? (
              <InlineAction action={setElectionStatusAction} fields={{ id, status: "OUVERTE" }} variant="success" size="md" confirm="Ouvrir le vote ? Les candidatures seront figées.">Ouvrir le vote</InlineAction>
            ) : e.status === "OUVERTE" ? (
              <InlineAction action={setElectionStatusAction} fields={{ id, status: "CLOTUREE" }} variant="danger" size="md" confirm="Clôturer le vote et publier les résultats ?">Clôturer et dépouiller</InlineAction>
            ) : null
          ) : null
        }
      />
      {e.description ? <p className="mb-6 max-w-3xl text-sm text-muted">{e.description}</p> : null}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Candidats" value={cands.length} />
        <StatCard label="Votants" value={voters.n} tone="teal" />
        <StatCard label="Conditions" value={e.onlyInGoodStanding ? "Membres en règle" : "Tous les membres"} tone="accent" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title={closed ? "Résultats" : "Bulletin de vote"} />
          <CardBody>
            {closed ? (
              <ul className="space-y-4">
                {sorted.map((c, i) => (
                  <li key={c.id}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-semibold">{c.first} {c.last}{i === 0 && c.votes > 0 ? <span className="ml-2 rounded-full bg-teal-500 px-2 py-0.5 text-[10px] text-white uppercase">En tête</span> : null}</span>
                      <span className="tabular-nums">{c.votes} voix</span>
                    </div>
                    <ProgressBar value={c.votes} max={total} tone={i === 0 ? "bg-teal-500" : "bg-brand-400"} label={`Part des voix : ${c.first} ${c.last}`} />
                  </li>
                ))}
                <li className="text-sm text-muted">Votes blancs : {blank} · Total des suffrages : {total}</li>
              </ul>
            ) : voted.n > 0 ? (
              <p className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-5" /> Vous avez voté. Merci.</p>
            ) : !inWindow ? (
              <Alert tone="info">{e.status === "BROUILLON" ? "Le vote n'est pas encore ouvert." : now < e.startsAt.getTime() ? `Ouverture le ${dateTimeFr(e.startsAt)}.` : "La période de vote est terminée."}</Alert>
            ) : !eligible ? (
              <Alert tone="warning" title="Vous ne pouvez pas voter">
                {user.memberId ? `Ce scrutin est réservé aux membres en règle. ${standing?.reasons.join(", ")}.` : "Votre compte n'est rattaché à aucune fiche membre."}
              </Alert>
            ) : (
              <BallotForm electionId={id} candidates={cands.map((c) => ({ id: c.id, name: `${c.first} ${c.last}`, statement: c.statement }))} />
            )}
          </CardBody>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Garanties du scrutin" />
            <ul className="space-y-2 p-5 text-sm text-muted">
              <li className="flex gap-2"><Lock className="mt-0.5 size-4 shrink-0" /> Le registre des votants et l&apos;urne sont deux tables sans lien : personne, administrateur compris, ne peut relier un bulletin à un votant.</li>
              <li className="flex gap-2"><Lock className="mt-0.5 size-4 shrink-0" /> Un seul vote par compte, garanti par la base de données.</li>
              <li className="flex gap-2"><Lock className="mt-0.5 size-4 shrink-0" /> Résultats visibles uniquement après la clôture.</li>
            </ul>
          </Card>
          {manage && e.status === "BROUILLON" ? (
            <Card>
              <CardHeader title="Candidatures" description={cands.map((c) => `${c.first} ${c.last}`).join(", ") || "Aucune"} />
              <CardBody><CandidateForm electionId={id} members={await memberOptions()} /></CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
