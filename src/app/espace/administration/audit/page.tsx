import { and, asc, desc, gte, ilike, or, sql } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { verifyChain, type ChainReport } from "@/lib/audit-chain";
import { auditKey } from "@/lib/crypto";
import { Alert, Card, PageHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { FilterBar } from "@/components/ui/filters";
import { Badge } from "@/components/ui/badge";
import { dateTimeFr } from "@/lib/format";

export const metadata = { title: "Journal d'audit" };

const PAGE = 100;

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePermission("audit:read");
  const sp = await searchParams;
  let report: ChainReport | null = null;
  if (sp.verifier === "1") {
    const all = await db
      .select({
        seq: auditLogs.seq,
        userId: auditLogs.userId,
        userLabel: auditLogs.userLabel,
        action: auditLogs.action,
        entity: auditLogs.entity,
        entityId: auditLogs.entityId,
        details: auditLogs.details,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
        prevHash: auditLogs.prevHash,
        chainHash: auditLogs.chainHash,
      })
      .from(auditLogs)
      .orderBy(asc(auditLogs.seq));
    report = verifyChain(auditKey(), all);
    await audit(user, report.brokenAt ? "audit.verify_failed" : "audit.verify", "audit_log", null, { sealed: report.sealed });
  }
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const q = (sp.q ?? "").slice(0, 80);
  const since = sp.periode === "7" ? 7 : sp.periode === "30" ? 30 : null;
  const where = and(
    q ? or(ilike(auditLogs.action, `%${q}%`), ilike(auditLogs.userLabel, `%${q}%`), ilike(auditLogs.entity, `%${q}%`)) : undefined,
    since ? gte(auditLogs.createdAt, sql`now() - make_interval(days => ${since})`) : undefined,
  );
  const rows = await db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt), desc(auditLogs.seq)).limit(PAGE + 1).offset((page - 1) * PAGE);
  const more = rows.length > PAGE;
  return (
    <>
      <PageHeader
        title="Journal d'audit"
        description="Toutes les connexions et opérations sensibles, horodatées avec l'adresse IP. Chaque entrée est scellée par un sceau chaîné à la précédente : une modification ou une suppression faite directement dans la base est détectée."
        actions={
          <ButtonLink href="?verifier=1" variant="outline" prefetch={false}>
            <ShieldCheck className="size-4" /> Vérifier l&apos;intégrité
          </ButtonLink>
        }
      />
      {report ? (
        report.brokenAt ? (
          <Alert tone="danger" title="Chaîne de sceaux rompue" className="mb-6">
            Entrée n° {report.brokenAt.seq} du {dateTimeFr(report.brokenAt.createdAt)} ({report.brokenAt.action}) : {report.reason}. {report.sealed} entrée(s) vérifiée(s) avant
            l&apos;anomalie. Prévenez le Président et les commissaires aux comptes, puis comparez avec la dernière sauvegarde de la base.
          </Alert>
        ) : (
          <Alert tone="success" title="Journal intact" className="mb-6">
            {report.sealed} entrée(s) scellée(s) vérifiée(s){report.unsealed ? `, ${report.unsealed} antérieure(s) au scellement` : ""}.
            {report.lastHash ? ` Dernier sceau : ${report.lastHash.slice(0, 12)}…${report.lastHash.slice(-6)}.` : ""}
            {report.lastHash ? " Reportez ce sceau dans le procès-verbal des commissaires aux comptes : toute suppression ultérieure des dernières entrées deviendra visible." : ""}
          </Alert>
        )
      ) : null}
      <Card>
        <FilterBar
          q={sp.q}
          placeholder="Action, utilisateur, objet…"
          selects={[{ name: "periode", label: "Toute période", value: sp.periode, options: [{ value: "7", label: "7 derniers jours" }, { value: "30", label: "30 derniers jours" }] }]}
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Utilisateur</th>
                <th>Action</th>
                <th className="hidden lg:table-cell">Détails</th>
                <th className="hidden md:table-cell">IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, PAGE).map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-muted">{dateTimeFr(r.createdAt)}</td>
                  <td className="font-medium">{r.userLabel}</td>
                  <td>
                    <Badge tone={r.action.includes("failed") ? "red" : r.action.startsWith("auth") ? "teal" : "blue"}>{r.action}</Badge>
                    {r.entity ? <span className="ml-2 text-xs text-muted">{r.entity}</span> : null}
                  </td>
                  <td className="hidden max-w-xs truncate font-mono text-xs text-muted lg:table-cell">{r.details ? JSON.stringify(r.details) : ""}</td>
                  <td className="hidden font-mono text-xs text-muted md:table-cell">{r.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-between border-t border-border px-4 py-3 text-sm">
          {page > 1 ? <a className="font-semibold text-brand-700 hover:underline dark:text-brand-300" href={`?page=${page - 1}&q=${encodeURIComponent(q)}&periode=${sp.periode ?? ""}`}>← Plus récents</a> : <span />}
          {more ? <a className="font-semibold text-brand-700 hover:underline dark:text-brand-300" href={`?page=${page + 1}&q=${encodeURIComponent(q)}&periode=${sp.periode ?? ""}`}>Plus anciens →</a> : null}
        </div>
      </Card>
    </>
  );
}
