import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { HeartHandshake, Plus } from "lucide-react";
import { db } from "@/db";
import { assistanceRequests, members } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { ASSISTANCE_STATUS_LABELS, ASSISTANCE_TYPE_LABELS, dateTimeFr, fcfa } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { FilterBar } from "@/components/ui/filters";
import { SlaBadge } from "@/components/sla-badge";

export const metadata = { title: "Assistances" };

export default async function AssistancesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const all = hasPermission(user, "assistance:read");
  const statuses = sp.statut ? [sp.statut] : undefined;
  const rows = await db
    .select({ a: assistanceRequests, firstName: members.firstName, lastName: members.lastName, matricule: members.matricule })
    .from(assistanceRequests)
    .innerJoin(members, eq(members.id, assistanceRequests.memberId))
    .where(
      and(
        all ? undefined : eq(assistanceRequests.memberId, user.memberId ?? "00000000-0000-0000-0000-000000000000"),
        statuses ? inArray(assistanceRequests.status, statuses as ("SOUMIS" | "EN_ETUDE" | "APPROUVE" | "REJETE" | "VERSE")[]) : undefined,
        sp.type ? eq(assistanceRequests.type, sp.type as "NAISSANCE") : undefined,
      ),
    )
    .orderBy(desc(assistanceRequests.submittedAt));
  const q = (sp.q ?? "").toLowerCase();
  const list = rows.filter((r) => !q || `${r.firstName} ${r.lastName} ${r.a.reference} ${r.matricule}`.toLowerCase().includes(q));
  return (
    <>
      <PageHeader
        title="Assistances"
        description={all ? "Dossiers d'assistance aux membres : délai de réponse de 48 heures ouvrables (art. 12 RI)." : "Vos demandes d'assistance et leur suivi."}
        actions={
          <ButtonLink href="/espace/assistances/nouvelle" variant="accent">
            <Plus className="size-4" /> Nouvelle demande
          </ButtonLink>
        }
      />
      <Card>
        {all ? (
          <FilterBar
            q={sp.q}
            placeholder="Nom, matricule, référence…"
            selects={[
              { name: "statut", label: "Tous les états", value: sp.statut, options: Object.entries(ASSISTANCE_STATUS_LABELS).map(([value, label]) => ({ value, label })) },
              { name: "type", label: "Tous les événements", value: sp.type, options: Object.entries(ASSISTANCE_TYPE_LABELS).map(([value, label]) => ({ value, label })) },
            ]}
          />
        ) : null}
        {list.length === 0 ? (
          <EmptyState icon={<HeartHandshake className="size-6" />} title="Aucun dossier">
            Les demandes déposées apparaîtront ici.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Dossier</th>
                  <th className="hidden md:table-cell">Événement</th>
                  <th className="hidden lg:table-cell">Déposé le</th>
                  <th>Montant</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {list.map(({ a, firstName, lastName }) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/espace/assistances/${a.id}`} className="font-semibold hover:underline">
                        {a.reference}
                      </Link>
                      <span className="block text-xs text-muted">
                        {firstName} {lastName}
                      </span>
                    </td>
                    <td className="hidden md:table-cell">{ASSISTANCE_TYPE_LABELS[a.type]}</td>
                    <td className="hidden text-muted lg:table-cell">{dateTimeFr(a.submittedAt)}</td>
                    <td className="tabular-nums">{a.amountApproved ? fcfa(a.amountApproved) : a.amountProposed ? <span className="text-muted">{fcfa(a.amountProposed)}*</span> : "—"}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={a.status} label={ASSISTANCE_STATUS_LABELS[a.status]} />
                        {["SOUMIS", "EN_ETUDE"].includes(a.status) ? <SlaBadge dueAt={a.dueAt} /> : null}
                        {a.outsideYaounde ? <Badge tone="teal">Hors Yaoundé</Badge> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-4 py-3 text-xs text-muted">* Montant proposé par le barème, en attente de décision.</p>
          </div>
        )}
      </Card>
    </>
  );
}
