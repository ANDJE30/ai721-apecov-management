import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { fines, members, sanctions } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { memberOptions } from "@/lib/options";
import { getSettings } from "@/lib/settings";
import { SANCTION_LABELS, dateFr, fcfa, todayIso } from "@/lib/format";
import { Card, CardHeader, PageHeader, StatCard } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { FineForm, SanctionForm } from "./discipline-forms";
import { cancelFineAction } from "./actions";

export const metadata = { title: "Amendes et sanctions" };

export default async function DisciplinePage() {
  const user = await requirePermission("discipline:read");
  const canWrite = hasPermission(user, "discipline:write");
  const [fineRows, sanctionRows, s, opts] = await Promise.all([
    db.select({ f: fines, first: members.firstName, last: members.lastName }).from(fines).innerJoin(members, eq(members.id, fines.memberId)).orderBy(desc(fines.issuedAt)),
    db.select({ x: sanctions, first: members.firstName, last: members.lastName }).from(sanctions).innerJoin(members, eq(members.id, sanctions.memberId)).orderBy(desc(sanctions.startDate)),
    getSettings(),
    canWrite ? memberOptions() : Promise.resolve([]),
  ]);
  const unpaid = fineRows.filter((r) => r.f.status === "IMPAYEE");
  const today = todayIso();
  return (
    <>
      <PageHeader
        title="Amendes et sanctions"
        description="Amendes pour absence aux cérémonies (art. 13 RI) et sanctions en cas de malversations (art. 16 RI)."
        actions={
          canWrite ? (
            <>
              <Modal trigger={<><Plus className="size-4" /> Amende</>} title="Infliger une amende" wide><FineForm members={opts} today={today} amounts={{ death: s.fines.absenceMemberDeath, other: s.fines.absenceOther }} /></Modal>
              <Modal trigger="Sanction" title="Enregistrer une sanction" variant="outline" wide><SanctionForm members={opts} today={today} /></Modal>
            </>
          ) : null
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Amendes impayées" value={unpaid.length} tone="red" />
        <StatCard label="Montant à recouvrer" value={fcfa(unpaid.reduce((a, r) => a + r.f.amount, 0))} tone="accent" />
        <StatCard label="Sanctions en vigueur" value={sanctionRows.filter((r) => !r.x.endDate || r.x.endDate >= today).length} />
      </div>
      <div className="space-y-6">
        <Card>
          <CardHeader title="Amendes" description="Encaissement par la trésorerie (nature « Amende ») : l'amende passe alors à « payée »." />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Membre</th><th>Motif</th><th>Montant</th><th>État</th><th /></tr></thead>
              <tbody>
                {fineRows.map(({ f, first, last }) => (
                  <tr key={f.id}>
                    <td className="font-semibold"><Link href={`/espace/membres/${f.memberId}?onglet=solidarite`} className="hover:underline">{first} {last}</Link><span className="block text-xs font-normal text-muted">{dateFr(f.issuedAt)}</span></td>
                    <td className="max-w-md">{f.reason}</td>
                    <td className="font-semibold tabular-nums">{fcfa(f.amount)}</td>
                    <td><StatusBadge status={f.status === "ANNULEE" ? "ANNULEE_F" : f.status} label={f.status === "IMPAYEE" ? "Impayée" : f.status === "PAYEE" ? "Payée" : "Annulée"} /></td>
                    <td className="text-right">{canWrite && f.status === "IMPAYEE" ? <InlineAction action={cancelFineAction} fields={{ id: f.id }} variant="ghost" confirm="Annuler cette amende ?">Annuler</InlineAction> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardHeader title="Sanctions" />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Membre</th><th>Sanction</th><th className="hidden md:table-cell">Motifs</th><th>Période</th></tr></thead>
              <tbody>
                {sanctionRows.length === 0 ? <tr><td colSpan={4} className="text-center text-muted">Aucune sanction.</td></tr> : null}
                {sanctionRows.map(({ x, first, last }) => (
                  <tr key={x.id}>
                    <td className="font-semibold">{first} {last}</td>
                    <td>{SANCTION_LABELS[x.type]}<span className="block text-xs text-muted">{x.decidedBy}{x.amount ? ` · ${fcfa(x.amount)}` : ""}</span></td>
                    <td className="hidden max-w-sm text-muted md:table-cell">{x.reason}</td>
                    <td className="text-muted">{dateFr(x.startDate)} → {x.endDate ? dateFr(x.endDate) : "…"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
