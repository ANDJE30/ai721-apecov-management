import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { attendances, decisions, meetings, members, users } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { getSettings } from "@/lib/settings";
import { memberOptions } from "@/lib/options";
import { DECISION_STATUS_LABELS, MEETING_STATUS_LABELS, MEETING_TYPE_LABELS, dateFr, dateTimeFr, longDateFr } from "@/lib/format";
import { Alert, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { PrintButton } from "@/components/print-button";
import { AttendanceForm, DecisionForm, MinutesForm } from "../meeting-forms";
import { approveMinutesAction, decisionStatusAction } from "../actions";

export const metadata = { title: "Réunion" };

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [m] = await db.select().from(meetings).where(eq(meetings.id, id));
  if (!m) notFound();
  const bureau = hasPermission(user, "bureau:access");
  if (!bureau && !m.type.startsWith("AG")) notFound();
  const canWrite = hasPermission(user, "meetings:write");
  const [att, decs, s, roster] = await Promise.all([
    db.select({ memberId: attendances.memberId, status: attendances.status, first: members.firstName, last: members.lastName }).from(attendances).innerJoin(members, eq(members.id, attendances.memberId)).where(eq(attendances.meetingId, id)),
    db.select({ d: decisions, first: members.firstName, last: members.lastName }).from(decisions).leftJoin(members, eq(members.id, decisions.responsibleId)).where(eq(decisions.meetingId, id)).orderBy(asc(decisions.createdAt)),
    getSettings(),
    m.type.startsWith("AG")
      ? db.select({ id: members.id, first: members.firstName, last: members.lastName }).from(members).where(and(eq(members.status, "ACTIF"), ne(members.category, "SYMPATHISANT"))).orderBy(members.lastName)
      : db.select({ id: members.id, first: members.firstName, last: members.lastName }).from(members).innerJoin(users, eq(users.memberId, members.id)).where(and(eq(members.status, "ACTIF"), ne(users.role, "MEMBRE"))).orderBy(members.lastName),
  ]);
  const present = att.filter((a) => a.status === "PRESENT").length;
  const expected = roster.length;
  const quorum = expected ? Math.round((present / expected) * 100) : 0;
  const statusMap = new Map(att.map((a) => [a.memberId, a.status]));
  const memberOpts = canWrite ? await memberOptions() : [];
  const showMinutes = m.minutes && (bureau || m.minutesApprovedAt);

  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/espace/reunions" className="hover:underline">Réunions</Link>}
        title={m.title}
        description={`${MEETING_TYPE_LABELS[m.type]} · ${longDateFr(m.scheduledAt)} à ${m.scheduledAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" })} · ${m.location}`}
        actions={
          <>
            <PrintButton label="Imprimer (convocation / PV)" />
            {canWrite && m.minutes && !m.minutesApprovedAt ? (
              <InlineAction action={approveMinutesAction} fields={{ meetingId: id }} variant="success" size="md" confirm="Adopter le compte rendu et le diffuser aux membres ?">
                Adopter le compte rendu
              </InlineAction>
            ) : null}
          </>
        }
      />
      <div className="mb-6 flex flex-wrap gap-2">
        <StatusBadge status={m.status} label={MEETING_STATUS_LABELS[m.status]} />
        {m.minutesApprovedAt ? <Badge tone="teal">Compte rendu adopté le {dateFr(m.minutesApprovedAt)}</Badge> : null}
        {att.length ? <Badge tone={quorum >= s.governance.quorumPercent ? "green" : "red"}>Présence {quorum} % (quorum {s.governance.quorumPercent} %)</Badge> : null}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Ordre du jour" />
            <CardBody>
              <p className="text-sm whitespace-pre-line">{m.agenda || "Non renseigné."}</p>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Compte rendu" actions={canWrite ? <Modal trigger="Rédiger / modifier" title="Compte rendu" variant="outline" size="sm" wide><MinutesForm meetingId={id} minutes={m.minutes ?? ""} status={m.status} /></Modal> : null} />
            <CardBody>
              {showMinutes ? <div className="prose-apecov text-sm whitespace-pre-line">{m.minutes}</div> : <p className="text-sm text-muted">{m.minutes ? "En attente d'adoption." : "Pas encore rédigé."}</p>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Décisions et suivi" description="Le BEX veille à l'application des décisions (art. 13 des statuts)." />
            <ul className="divide-y divide-border">
              {decs.length === 0 ? <li className="px-5 py-4 text-sm text-muted">Aucune décision enregistrée.</li> : null}
              {decs.map(({ d, first, last }) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{d.text}</p>
                    <p className="text-xs text-muted">{first ? `${first} ${last}` : "Sans responsable"} · {d.dueDate ? `échéance ${dateFr(d.dueDate)}` : "sans échéance"}</p>
                  </div>
                  <StatusBadge status={d.status} label={DECISION_STATUS_LABELS[d.status]} />
                  {canWrite && d.status !== "FAIT" ? (
                    <InlineAction action={decisionStatusAction} fields={{ id: d.id, meetingId: id, status: d.status === "A_FAIRE" ? "EN_COURS" : "FAIT" }} variant="ghost">
                      {d.status === "A_FAIRE" ? "Démarrer" : "Marquer fait"}
                    </InlineAction>
                  ) : null}
                </li>
              ))}
            </ul>
            {canWrite ? (
              <CardBody className="border-t border-border">
                <DecisionForm meetingId={id} members={memberOpts} />
              </CardBody>
            ) : null}
          </Card>
        </div>
        <Card>
          <CardHeader title="Feuille de présence" description={`${present} présent(s) sur ${expected} attendu(s)`} />
          <CardBody>
            {canWrite ? (
              <AttendanceForm meetingId={id} rows={roster.map((r) => ({ id: r.id, name: `${r.last} ${r.first}`, status: statusMap.get(r.id) }))} />
            ) : att.length ? (
              <ul className="space-y-1 text-sm">
                {att.filter((a) => a.status === "PRESENT").map((a) => (
                  <li key={a.memberId}>{a.last} {a.first}</li>
                ))}
              </ul>
            ) : (
              <Alert tone="info">La feuille de présence sera publiée après la réunion.</Alert>
            )}
          </CardBody>
        </Card>
      </div>
      <p className="mt-6 hidden text-xs print:block">Document édité le {dateTimeFr(new Date())} · {s.association.acronym}</p>
    </>
  );
}
