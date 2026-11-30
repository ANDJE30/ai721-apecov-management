import { count, desc, eq } from "drizzle-orm";
import { Plus } from "lucide-react";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { emiTeams, mandates, members } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { memberOptions } from "@/lib/options";
import { POSITION_LABELS, dateFr, todayIso } from "@/lib/format";
import { Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EndMandateForm, MandateForm, TeamForm } from "./bureau-forms";

export const metadata = { title: "Bureau et EMI" };

export default async function BureauPage() {
  const user = await requirePermission("members:read");
  const canWrite = hasPermission(user, "members:write");
  const cap = alias(members, "cap");
  const vice = alias(members, "vice");
  const [rows, teams, sizes, opts] = await Promise.all([
    db.select({ m: mandates, first: members.firstName, last: members.lastName }).from(mandates).innerJoin(members, eq(members.id, mandates.memberId)).orderBy(desc(mandates.isActive), desc(mandates.startDate)),
    db.select({ t: emiTeams, capFirst: cap.firstName, capLast: cap.lastName, viceFirst: vice.firstName, viceLast: vice.lastName }).from(emiTeams).leftJoin(cap, eq(cap.id, emiTeams.captainId)).leftJoin(vice, eq(vice.id, emiTeams.viceCaptainId)).orderBy(emiTeams.name),
    db.select({ teamId: members.emiTeamId, n: count() }).from(members).where(eq(members.status, "ACTIF")).groupBy(members.emiTeamId),
    canWrite ? memberOptions() : Promise.resolve([]),
  ]);
  const today = todayIso();
  return (
    <>
      <PageHeader
        title="Bureau exécutif, organes et EMI"
        description="Composition des organes (art. 8 et 10 des statuts) et équipes mobiles d'intervention (art. 1 RI)."
        actions={canWrite ? <Modal trigger={<><Plus className="size-4" /> Mandat</>} title="Enregistrer un mandat" wide><MandateForm members={opts} today={today} /></Modal> : null}
      />
      <Card>
        <CardHeader title="Mandats" />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Fonction</th>
                <th>Titulaire</th>
                <th className="hidden sm:table-cell">Période</th>
                <th>État</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ m, first, last }) => (
                <tr key={m.id}>
                  <td className="font-semibold">{m.title || POSITION_LABELS[m.position]}</td>
                  <td>{first} {last}</td>
                  <td className="hidden text-muted sm:table-cell">{dateFr(m.startDate)} → {m.endDate ? dateFr(m.endDate) : "…"}</td>
                  <td>{m.isActive ? <Badge tone="green">En cours</Badge> : <Badge>Terminé</Badge>}</td>
                  <td className="text-right">
                    {canWrite && m.isActive ? <Modal trigger="Clôturer" title="Clôturer le mandat" variant="ghost" size="sm"><EndMandateForm id={m.id} today={today} /></Modal> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="mt-8 mb-4 flex items-end justify-between">
        <h2 className="text-xl font-extrabold">Équipes mobiles d&apos;intervention</h2>
        {canWrite ? <Modal trigger={<><Plus className="size-4" /> Équipe</>} title="Nouvelle EMI" variant="outline"><TeamForm members={opts} /></Modal> : null}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {teams.map(({ t, capFirst, capLast, viceFirst, viceLast }) => (
          <Card key={t.id}>
            <CardHeader title={t.name} description={t.description ?? undefined} actions={canWrite ? <Modal trigger="Modifier" title={t.name} variant="ghost" size="sm"><TeamForm members={opts} team={t} /></Modal> : null} />
            <CardBody className="space-y-1.5 text-sm">
              <p><span className="text-muted">Capitaine :</span> {capFirst ? `${capFirst} ${capLast}` : "—"}</p>
              <p><span className="text-muted">Vice-capitaine :</span> {viceFirst ? `${viceFirst} ${viceLast}` : "—"}</p>
              <p><span className="text-muted">Membres actifs :</span> {sizes.find((x) => x.teamId === t.id)?.n ?? 0}</p>
            </CardBody>
          </Card>
        ))}
      </div>
    </>
  );
}
