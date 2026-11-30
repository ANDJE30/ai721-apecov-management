import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { HandCoins, Plus } from "lucide-react";
import { db } from "@/db";
import { campaigns, payments } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { memberOptions } from "@/lib/options";
import { CAMPAIGN_TYPE_LABELS, dateFr, fcfa } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { ProgressBar } from "@/components/ui/charts";
import { CampaignForm } from "./campaign-form";

export const metadata = { title: "Mains levées" };

export default async function CampaignsPage() {
  const user = await requirePermission("finance:read");
  const rows = await db
    .select({
      c: campaigns,
      total: sql<number>`coalesce(sum(case when ${payments.status}='VALIDE' then ${payments.amount} end),0)::int`,
      n: sql<number>`count(${payments.id}) filter (where ${payments.status}='VALIDE')::int`,
    })
    .from(campaigns)
    .leftJoin(payments, eq(payments.campaignId, campaigns.id))
    .groupBy(campaigns.id)
    .orderBy(desc(campaigns.openedAt));
  return (
    <>
      <PageHeader
        title="Mains levées et contributions"
        description="Contributions volontaires, contributions spéciales en cas de décès d'un membre et primes de bonne séparation (art. 11 et 14 RI)."
        actions={
          hasPermission(user, "campaigns:write") ? (
            <Modal trigger={<><Plus className="size-4" /> Nouvelle campagne</>} title="Ouvrir une main levée" wide>
              <CampaignForm members={await memberOptions()} />
            </Modal>
          ) : null
        }
      />
      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={<HandCoins className="size-6" />} title="Aucune campagne" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map(({ c, total, n }) => (
            <Link key={c.id} href={`/espace/contributions/${c.id}`} className="card block p-5 transition hover:border-brand-300">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-accent-600">{CAMPAIGN_TYPE_LABELS[c.type]}</p>
                  <h2 className="mt-1 font-bold">{c.title}</h2>
                </div>
                <StatusBadge status={c.status} label={c.status === "OUVERTE" ? "Ouverte" : "Clôturée"} />
              </div>
              <p className="mt-3 text-2xl font-extrabold tabular-nums">{fcfa(total)}</p>
              <p className="text-xs text-muted">{n} contributeur(s) · ouverte le {dateFr(c.openedAt)}</p>
              {c.targetAmount ? <div className="mt-3"><ProgressBar value={total} max={c.targetAmount} label={`Objectif atteint : ${c.title}`} /></div> : null}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
