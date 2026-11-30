import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { campaigns, members, payments } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { getSettings } from "@/lib/settings";
import { paymentFormOptions } from "@/lib/options";
import { CAMPAIGN_TYPE_LABELS, PAYMENT_METHOD_LABELS, dateFr, fcfa, todayIso } from "@/lib/format";
import { Card, CardBody, CardHeader, PageHeader, StatCard } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { PrintButton } from "@/components/print-button";
import { PaymentForm } from "../../cotisations/payment-form";
import { closeCampaignAction, remitCampaignAction } from "../actions";

export const metadata = { title: "Main levée" };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("finance:read");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db.select({ c: campaigns, first: members.firstName, last: members.lastName }).from(campaigns).leftJoin(members, eq(members.id, campaigns.beneficiaryMemberId)).where(eq(campaigns.id, id));
  if (!row) notFound();
  const c = row.c;
  const list = await db
    .select({ p: payments, first: members.firstName, last: members.lastName })
    .from(payments)
    .leftJoin(members, eq(members.id, payments.memberId))
    .where(and(eq(payments.campaignId, id), eq(payments.status, "VALIDE")))
    .orderBy(asc(payments.createdAt));
  const total = list.reduce((a, r) => a + r.p.amount, 0);
  const s = await getSettings();
  const canWrite = hasPermission(user, "dues:write");
  const beneficiary = row.first ? `${row.first} ${row.last}` : c.beneficiaryName;
  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/espace/contributions" className="hover:underline">Mains levées</Link>}
        title={c.title}
        description={`${CAMPAIGN_TYPE_LABELS[c.type]} · bénéficiaire : ${beneficiary}`}
        actions={
          <>
            <PrintButton label="Liste à imprimer (3 exemplaires)" />
            {c.status === "OUVERTE" && canWrite ? (
              <Modal trigger={<><Plus className="size-4" /> Contribution</>} title="Enregistrer une contribution" wide>
                <PaymentForm {...await paymentFormOptions()} monthlyAmount={s.dues.monthlyAmount} today={todayIso()} defaultType={c.type === "VOLONTAIRE" || c.type === "BONNE_SEPARATION" ? "CONTRIBUTION_VOLONTAIRE" : "CONTRIBUTION_SPECIALE"} defaultCampaignId={c.id} />
              </Modal>
            ) : null}
            {c.status === "OUVERTE" && hasPermission(user, "orders:create") && total > 0 ? (
              <InlineAction action={remitCampaignAction} fields={{ id }} variant="success" size="md" confirm={`Clôturer et préparer l'ordre de paiement de ${total} F CFA au bénéficiaire ?`}>
                Reverser au bénéficiaire
              </InlineAction>
            ) : null}
            {c.status === "OUVERTE" && hasPermission(user, "campaigns:write") ? (
              <InlineAction action={closeCampaignAction} fields={{ id }} size="md" confirm="Clôturer sans reversement ?">Clôturer</InlineAction>
            ) : null}
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Collecté" value={fcfa(total)} tone="green" />
        <StatCard label="Contributeurs" value={list.length} />
        <StatCard label="Montant suggéré" value={c.amountPerMember ? fcfa(c.amountPerMember) : "Libre"} tone="accent" hint={c.targetAmount ? `Objectif ${fcfa(c.targetAmount)}` : undefined} />
      </div>
      {c.description ? <p className="mb-6 text-sm text-muted">{c.description}</p> : null}
      <Card>
        <CardHeader title="Liste des contributeurs" description="Un exemplaire pour le bénéficiaire, un pour le Trésorier, un pour le Commissaire aux comptes (art. 11 RI)." actions={<StatusBadge status={c.status} label={c.status === "OUVERTE" ? "Ouverte" : "Clôturée"} />} />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>N°</th>
                <th>Nom</th>
                <th className="hidden sm:table-cell">Date</th>
                <th className="hidden md:table-cell">Mode</th>
                <th className="text-right">Montant</th>
              </tr>
            </thead>
            <tbody>
              {list.map(({ p, first, last }, i) => (
                <tr key={p.id}>
                  <td className="text-muted">{i + 1}</td>
                  <td className="font-medium">{first ? `${first} ${last}` : p.payerName}</td>
                  <td className="hidden sm:table-cell">{dateFr(p.paidAt)}</td>
                  <td className="hidden md:table-cell">{PAYMENT_METHOD_LABELS[p.method]}</td>
                  <td className="text-right font-semibold tabular-nums">{fcfa(p.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-surface-2 font-bold">
                <td colSpan={4} className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right tabular-nums">{fcfa(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <CardBody className="hidden grid-cols-3 gap-6 pt-10 text-center text-xs print:grid">
          <p>Le Trésorier</p>
          <p>Le Commissaire aux comptes</p>
          <p>Le bénéficiaire</p>
        </CardBody>
      </Card>
    </>
  );
}
