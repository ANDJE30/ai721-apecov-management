import Link from "next/link";
import { Download, UserPlus, Users } from "lucide-react";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { activeMembersWithStanding } from "@/lib/standing";
import { db } from "@/db";
import { members } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { Alert, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { FilterBar } from "@/components/ui/filters";
import { CATEGORY_LABELS, STATUS_LABELS, dateFr } from "@/lib/format";
import { seniorityYears } from "@/lib/business";

export const metadata = { title: "Membres" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePermission("members:read");
  const sp = await searchParams;
  const all = await activeMembersWithStanding();
  const gone = sp.statut && ["RADIE", "DECEDE"].includes(sp.statut)
    ? await db.select().from(members).where(inArray(members.status, [sp.statut as "RADIE" | "DECEDE"]))
    : [];
  const q = (sp.q ?? "").toLowerCase();
  const list = [
    ...all,
    ...gone.map((m) => ({ ...m, standing: { inGoodStanding: false, unpaidPeriods: [], reasons: [] as string[] } })),
  ].filter(
    (m) =>
      (!q || `${m.firstName} ${m.lastName} ${m.matricule} ${m.collegeFunction ?? ""} ${m.phone ?? ""}`.toLowerCase().includes(q)) &&
      (!sp.statut || m.status === sp.statut) &&
      (!sp.categorie || m.category === sp.categorie) &&
      (!sp.situation || (sp.situation === "regle" ? m.standing.inGoodStanding : !m.standing.inGoodStanding)),
  );
  const canWrite = hasPermission(user, "members:write");
  return (
    <>
      <PageHeader
        title="Membres"
        description={`${all.filter((m) => m.status === "ACTIF").length} membres actifs · ${all.filter((m) => m.standing.inGoodStanding).length} en règle`}
        actions={
          <>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- téléchargement de fichier */}
            <a href="/espace/membres/export" className={buttonClass("outline")}>
              <Download className="size-4" /> Export Excel (CSV)
            </a>
            {canWrite ? (
              <ButtonLink href="/espace/membres/nouveau">
                <UserPlus className="size-4" /> Nouveau membre
              </ButtonLink>
            ) : null}
          </>
        }
      />
      {sp.supprime ? <Alert tone="success" className="mb-4">Membre supprimé.</Alert> : null}
      <Card>
        <FilterBar
          q={sp.q}
          placeholder="Nom, matricule, fonction, téléphone…"
          selects={[
            { name: "statut", label: "Tous les statuts", value: sp.statut, options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })) },
            { name: "categorie", label: "Toutes catégories", value: sp.categorie, options: Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label })) },
            { name: "situation", label: "Toute situation", value: sp.situation, options: [{ value: "regle", label: "En règle" }, { value: "retard", label: "Pas en règle" }] },
          ]}
        />
        {list.length === 0 ? (
          <EmptyState icon={<Users className="size-6" />} title="Aucun membre ne correspond">
            Modifiez les filtres ou inscrivez un nouveau membre.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Membre</th>
                  <th className="hidden md:table-cell">Fonction</th>
                  <th className="hidden lg:table-cell">Ancienneté</th>
                  <th className="hidden sm:table-cell">Catégorie</th>
                  <th>Situation</th>
                </tr>
              </thead>
              <tbody>
                {list.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <Link href={`/espace/membres/${m.id}`} className="group flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-100">
                          {m.firstName.charAt(0)}
                          {m.lastName.charAt(0)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold group-hover:text-brand-700 dark:group-hover:text-brand-300">
                            {m.lastName} {m.firstName}
                          </span>
                          <span className="block text-xs text-muted">{m.matricule}{m.phone ? ` · ${m.phone}` : ""}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="hidden max-w-[14rem] truncate text-muted md:table-cell">{m.collegeFunction ?? "—"}</td>
                    <td className="hidden text-muted lg:table-cell">
                      {seniorityYears(m.joinDate)} an(s) <span className="text-xs">· depuis {dateFr(m.joinDate, { month: "short", year: "numeric", day: undefined })}</span>
                    </td>
                    <td className="hidden sm:table-cell">{CATEGORY_LABELS[m.category]}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {m.status !== "ACTIF" ? <StatusBadge status={m.status} label={STATUS_LABELS[m.status]} /> : null}
                        {m.status === "ACTIF" ? (
                          m.standing.inGoodStanding ? (
                            <Badge tone="green">En règle</Badge>
                          ) : (
                            <Badge tone="red">{m.standing.unpaidPeriods.length ? `${m.standing.unpaidPeriods.length} mois dû(s)` : "Pas en règle"}</Badge>
                          )
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
