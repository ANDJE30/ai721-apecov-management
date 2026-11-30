import { desc, inArray } from "drizzle-orm";
import { FileText, FolderOpen, Upload } from "lucide-react";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { DOC_CATEGORY_LABELS, VISIBILITY_LABELS, dateFr } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { FilterBar } from "@/components/ui/filters";
import { UploadForm } from "./upload-form";
import { deleteDocumentAction } from "./actions";

export const metadata = { title: "Documents" };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const vis: ("PUBLIC" | "MEMBRES" | "BUREAU")[] = hasPermission(user, "documents:bureau") ? ["PUBLIC", "MEMBRES", "BUREAU"] : ["PUBLIC", "MEMBRES"];
  const rows = await db
    .select({ id: documents.id, title: documents.title, category: documents.category, description: documents.description, visibility: documents.visibility, fileName: documents.fileName, size: documents.size, createdAt: documents.createdAt, sha256: documents.sha256 })
    .from(documents)
    .where(inArray(documents.visibility, vis))
    .orderBy(desc(documents.createdAt));
  const q = (sp.q ?? "").toLowerCase();
  const list = rows.filter((d) => (!q || `${d.title} ${d.description ?? ""}`.toLowerCase().includes(q)) && (!sp.categorie || d.category === sp.categorie));
  const canWrite = hasPermission(user, "documents:write");
  return (
    <>
      <PageHeader
        title="Documents et archives"
        description="Procès-verbaux, rapports des commissaires aux comptes, correspondances. Chaque fichier est contrôlé (type réel, taille) et horodaté."
        actions={canWrite ? <Modal trigger={<><Upload className="size-4" /> Archiver un document</>} title="Archiver un document"><UploadForm /></Modal> : null}
      />
      <Card>
        <FilterBar q={sp.q} placeholder="Titre, description…" selects={[{ name: "categorie", label: "Toutes catégories", value: sp.categorie, options: Object.entries(DOC_CATEGORY_LABELS).map(([value, label]) => ({ value, label })) }]} />
        {list.length === 0 ? (
          <EmptyState icon={<FolderOpen className="size-6" />} title="Aucun document">Les documents archivés par le Secrétariat apparaîtront ici. La brochure des statuts est téléchargeable depuis la vitrine.</EmptyState>
        ) : (
          <ul className="divide-y divide-border">
            {list.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <FileText className="size-6 text-accent-500" />
                <div className="min-w-0 flex-1">
                  <a href={`/espace/documents/${d.id}`} className="font-semibold hover:underline">{d.title}</a>
                  <p className="text-xs text-muted">{DOC_CATEGORY_LABELS[d.category]} · {dateFr(d.createdAt)} · {Math.ceil(d.size / 1024)} Ko{d.description ? ` · ${d.description}` : ""}</p>
                </div>
                <Badge tone={d.visibility === "BUREAU" ? "orange" : d.visibility === "PUBLIC" ? "teal" : "gray"}>{VISIBILITY_LABELS[d.visibility]}</Badge>
                {canWrite ? <InlineAction action={deleteDocumentAction} fields={{ id: d.id }} variant="ghost" confirm="Supprimer ce document ?">Supprimer</InlineAction> : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
