import Image from "next/image";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, members, payments, users } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { getSettings } from "@/lib/settings";
import { PAYMENT_METHOD_LABELS, PAYMENT_TYPE_LABELS, dateFr, dateTimeFr, fcfa, periodLabel } from "@/lib/format";
import { numberToFrench } from "@/lib/words";
import { PrintButton } from "@/components/print-button";

export const metadata = { title: "Reçu de paiement" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [p] = await db
    .select({ p: payments, firstName: members.firstName, lastName: members.lastName, matricule: members.matricule, recorder: users.displayName, campaign: campaigns.title })
    .from(payments)
    .leftJoin(members, eq(members.id, payments.memberId))
    .leftJoin(users, eq(users.id, payments.validatedById))
    .leftJoin(campaigns, eq(campaigns.id, payments.campaignId))
    .where(eq(payments.id, id));
  if (!p || p.p.status !== "VALIDE") notFound();
  if (!hasPermission(user, "dues:read") && p.p.memberId !== user.memberId) notFound();
  const s = await getSettings();
  const payer = p.firstName ? `${p.firstName} ${p.lastName} (${p.matricule})` : p.p.payerName ?? "—";
  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-4 flex justify-end">
        <PrintButton label="Imprimer / PDF" />
      </div>
      <div className="card overflow-hidden">
        <div className="flex items-center gap-4 border-b-4 border-accent-500 bg-brand-900 px-6 py-5 text-white">
          <Image src="/brand/logo.png" alt="" width={56} height={56} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-extrabold">{s.association.acronym}</p>
            <p className="text-xs text-brand-200">{s.association.name}</p>
            <p className="text-xs text-brand-200">{s.association.address}, {s.association.city}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-brand-200 uppercase">Reçu n°</p>
            <p className="font-mono font-bold">{p.p.receiptNumber}</p>
          </div>
        </div>
        <div className="space-y-5 p-6 text-sm">
          <h1 className="text-center text-xl font-extrabold tracking-wide uppercase">Reçu de paiement</h1>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-muted">Reçu de</dt>
            <dd className="font-semibold">{payer}</dd>
            <dt className="text-muted">Objet</dt>
            <dd className="font-semibold">
              {PAYMENT_TYPE_LABELS[p.p.type]}
              {p.p.period ? ` · ${periodLabel(p.p.period, true)}` : ""}
              {p.campaign ? ` · ${p.campaign}` : ""}
            </dd>
            <dt className="text-muted">Montant</dt>
            <dd className="text-lg font-extrabold">{fcfa(p.p.amount)}</dd>
            <dt className="text-muted">En lettres</dt>
            <dd className="italic">{numberToFrench(p.p.amount)} francs CFA</dd>
            <dt className="text-muted">Mode de paiement</dt>
            <dd>
              {PAYMENT_METHOD_LABELS[p.p.method]}
              {p.p.reference ? ` · réf. ${p.p.reference}` : ""}
            </dd>
            <dt className="text-muted">Date du paiement</dt>
            <dd>{dateFr(p.p.paidAt, { day: "numeric", month: "long", year: "numeric" })}</dd>
            <dt className="text-muted">Validé par</dt>
            <dd>{p.recorder ?? "Trésorerie"} {p.p.validatedAt ? `le ${dateTimeFr(p.p.validatedAt)}` : ""}</dd>
          </dl>
          <div className="flex items-end justify-between border-t border-dashed border-border pt-5">
            <p className="max-w-xs text-xs text-muted">Reçu généré électroniquement par la plateforme APECOV. Il fait foi sans signature manuscrite.</p>
            <div className="text-center">
              <p className="text-xs text-muted">Le Trésorier</p>
              <div className="mt-8 w-40 border-t border-border" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
