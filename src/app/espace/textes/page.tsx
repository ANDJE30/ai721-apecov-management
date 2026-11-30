import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { ExternalLink, Plus } from "lucide-react";
import { db } from "@/db";
import { legalArticles } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { dateFr } from "@/lib/format";
import { Alert, Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/filters";
import { Modal } from "@/components/ui/modal";
import { ArticleForm } from "./article-form";

export const metadata = { title: "Textes officiels" };

export default async function TextsPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  await requirePermission("content:write");
  const { onglet = "STATUTS" } = await searchParams;
  const doc = onglet === "REGLEMENT" ? "REGLEMENT" : "STATUTS";
  const rows = await db.select().from(legalArticles).where(eq(legalArticles.doc, doc)).orderBy(asc(legalArticles.sortOrder));
  const incomplete = rows.filter((r) => !r.isComplete).length;
  return (
    <>
      <PageHeader
        title="Textes officiels"
        description="Statuts et règlement intérieur publiés sur la vitrine. Toute modification est tracée dans le journal d'audit."
        actions={
          <>
            <Link href={doc === "STATUTS" ? "/statuts" : "/reglement-interieur"} target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              Voir en ligne <ExternalLink className="size-4" />
            </Link>
            <Modal trigger={<><Plus className="size-4" /> Article</>} title="Ajouter un article" wide><ArticleForm doc={doc} /></Modal>
          </>
        }
      />
      <Tabs base="/espace/textes" active={doc} tabs={[{ key: "STATUTS", label: "Statuts" }, { key: "REGLEMENT", label: "Règlement intérieur" }]} />
      {incomplete ? (
        <Alert tone="warning" className="mb-4" title={`${incomplete} article(s) à compléter`}>
          La version numérique reçue ne comportait que les pages paires de la brochure. Saisissez les passages manquants depuis l&apos;exemplaire imprimé, puis cochez « Article complet ».
        </Alert>
      ) : null}
      <Card>
        <ul className="divide-y divide-border">
          {rows.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Article {a.number}{a.heading ? ` · ${a.heading}` : ""}</p>
                <p className="truncate text-xs text-muted">{a.section} · modifié le {dateFr(a.updatedAt)}</p>
              </div>
              {a.isComplete ? <Badge tone="green">Complet</Badge> : <Badge tone="amber">À compléter</Badge>}
              <Modal trigger="Modifier" title={`Article ${a.number}`} variant="outline" size="sm" wide><ArticleForm article={a} /></Modal>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
