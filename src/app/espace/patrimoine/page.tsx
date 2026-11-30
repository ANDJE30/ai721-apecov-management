import { asc } from "drizzle-orm";
import { Package, Plus } from "lucide-react";
import { db } from "@/db";
import { assets } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { CONDITION_LABELS, dateFr, fcfa } from "@/lib/format";
import { Card, EmptyState, PageHeader, StatCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { PrintButton } from "@/components/print-button";
import { AssetForm } from "./asset-form";
import { deleteAssetAction } from "./actions";

export const metadata = { title: "Patrimoine" };

export default async function AssetsPage() {
  const user = await requirePermission("assets:read");
  const canWrite = hasPermission(user, "assets:write");
  const rows = await db.select().from(assets).orderBy(asc(assets.code));
  const nextCode = `PAT-${String(rows.length + 1).padStart(3, "0")}`;
  const tone = (c: string) => (c === "NEUF" || c === "BON" ? "green" : c === "MOYEN" ? "amber" : "red");
  return (
    <>
      <PageHeader
        title="Patrimoine mobilier"
        description="Le BEX entretient le patrimoine mobilier « en bon père de famille » (art. 15 RI) ; les commissaires aux comptes peuvent le contrôler à tout moment."
        actions={
          <>
            <PrintButton label="Imprimer l'inventaire" />
            {canWrite ? <Modal trigger={<><Plus className="size-4" /> Bien</>} title="Ajouter un bien" wide><AssetForm nextCode={nextCode} /></Modal> : null}
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Biens inventoriés" value={rows.length} />
        <StatCard label="Valeur d'acquisition" value={fcfa(rows.reduce((a, r) => a + (r.value ?? 0), 0))} tone="teal" />
        <StatCard label="À réparer ou remplacer" value={rows.filter((r) => ["MAUVAIS", "HORS_SERVICE"].includes(r.condition)).length} tone="red" />
      </div>
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={<Package className="size-6" />} title="Inventaire vide" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead><tr><th>Code</th><th>Désignation</th><th className="hidden md:table-cell">Emplacement</th><th>Qté</th><th className="hidden sm:table-cell">Valeur</th><th>État</th><th className="no-print" /></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono text-xs">{a.code}</td>
                    <td><p className="font-semibold">{a.name}</p><p className="text-xs text-muted">{a.category}{a.acquisitionDate ? ` · acquis le ${dateFr(a.acquisitionDate)}` : ""}</p></td>
                    <td className="hidden text-muted md:table-cell">{a.location}<span className="block text-xs">{a.custodian}</span></td>
                    <td className="tabular-nums">{a.quantity}</td>
                    <td className="hidden tabular-nums sm:table-cell">{a.value ? fcfa(a.value) : "—"}</td>
                    <td><Badge tone={tone(a.condition)}>{CONDITION_LABELS[a.condition]}</Badge></td>
                    <td className="no-print text-right whitespace-nowrap">
                      {canWrite ? (
                        <div className="flex justify-end gap-1">
                          <Modal trigger="Modifier" title={a.name} variant="ghost" size="sm" wide><AssetForm asset={a as unknown as Record<string, string | number | null>} /></Modal>
                          <InlineAction action={deleteAssetAction} fields={{ id: a.id }} variant="ghost" confirm="Retirer ce bien de l'inventaire ?">Retirer</InlineAction>
                        </div>
                      ) : null}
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
