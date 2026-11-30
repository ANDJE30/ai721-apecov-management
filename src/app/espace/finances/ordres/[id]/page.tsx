import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { CheckCircle2, Circle, PenLine } from "lucide-react";
import { db } from "@/db";
import { orderSignatures, paymentOrders, users } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { ORDER_SIGNER_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";
import { getSettings } from "@/lib/settings";
import { ORDER_STATUS_LABELS, TX_CATEGORY_LABELS, dateFr, dateTimeFr, fcfa, todayIso } from "@/lib/format";
import { numberToFrench } from "@/lib/words";
import { Alert, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { PrintButton } from "@/components/print-button";
import { PayForm, RejectOrderForm } from "../../finance-forms";
import { cancelOrderAction, signOrderAction } from "../../actions";

export const metadata = { title: "Ordre de paiement" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission("finance:read");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [op] = await db.select().from(paymentOrders).where(eq(paymentOrders.id, id));
  if (!op) notFound();
  const [sigs, s, [creator]] = await Promise.all([
    db.select({ role: orderSignatures.role, signedAt: orderSignatures.signedAt, name: users.displayName, userId: orderSignatures.userId }).from(orderSignatures).innerJoin(users, eq(users.id, orderSignatures.userId)).where(eq(orderSignatures.orderId, id)),
    getSettings(),
    op.createdById ? db.select({ name: users.displayName }).from(users).where(eq(users.id, op.createdById)) : Promise.resolve([{ name: "—" }]),
  ]);
  const hasTreasurer = sigs.some((x) => x.role === "TRESORIER");
  const hasPresident = sigs.some((x) => x.role === "PRESIDENT" || x.role === "VICE_PRESIDENT");
  const canSign = op.status === "SOUMIS" && hasPermission(user, "orders:sign") && ORDER_SIGNER_ROLES.includes(user.role) && !sigs.some((x) => x.userId === user.id) && (user.role === "TRESORIER" ? !hasTreasurer : !hasPresident);

  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/espace/finances?onglet=ordres" className="hover:underline">Ordres de paiement</Link>}
        title={`Ordre de paiement ${op.number}`}
        actions={
          <>
            <PrintButton />
            {canSign ? (
              <InlineAction action={signOrderAction} fields={{ id }} variant="primary" size="md" confirm={`Signer l'ordre ${op.number} de ${op.amount} F CFA ? Les signataires répondent solidairement des erreurs de gestion (art. 8 RI).`}>
                <PenLine className="size-4" /> Signer
              </InlineAction>
            ) : null}
            {["SOUMIS", "APPROUVE"].includes(op.status) && hasPermission(user, "orders:sign") ? (
              <Modal trigger="Rejeter" title="Rejeter l'ordre" variant="outline">
                <RejectOrderForm id={id} />
              </Modal>
            ) : null}
            {op.status === "APPROUVE" && hasPermission(user, "orders:pay") ? (
              <Modal trigger="Décaisser" title="Enregistrer le décaissement" variant="success">
                <PayForm id={id} today={todayIso()} />
              </Modal>
            ) : null}
            {op.status === "SOUMIS" && hasPermission(user, "orders:create") ? (
              <InlineAction action={cancelOrderAction} fields={{ id }} variant="ghost" size="md" confirm="Annuler cet ordre ?">Annuler</InlineAction>
            ) : null}
          </>
        }
      />
      {op.status === "REJETE" ? <Alert tone="danger" className="mb-4" title="Ordre rejeté">{op.rejectionReason}</Alert> : null}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="flex items-center gap-4 border-b-4 border-accent-500 bg-brand-900 px-6 py-4 text-white">
            <Image src="/brand/logo.png" alt="" width={48} height={48} />
            <div className="min-w-0 flex-1">
              <p className="font-display font-extrabold">{s.association.acronym} · Ordre de paiement</p>
              <p className="text-xs text-brand-200">{s.association.name}</p>
            </div>
            <p className="font-mono font-bold">{op.number}</p>
          </div>
          <CardBody>
            <dl className="grid gap-y-3 text-sm sm:grid-cols-[180px_1fr]">
              <dt className="text-muted">Bénéficiaire</dt>
              <dd className="font-semibold">{op.beneficiary}</dd>
              <dt className="text-muted">Objet</dt>
              <dd>{op.purpose}</dd>
              <dt className="text-muted">Montant</dt>
              <dd className="text-lg font-extrabold">{fcfa(op.amount)}</dd>
              <dt className="text-muted">En lettres</dt>
              <dd className="italic">{numberToFrench(op.amount)} francs CFA</dd>
              <dt className="text-muted">Imputation</dt>
              <dd>{TX_CATEGORY_LABELS[op.category]}</dd>
              <dt className="text-muted">Émis par</dt>
              <dd>{creator?.name} le {dateTimeFr(op.createdAt)}</dd>
              <dt className="text-muted">État</dt>
              <dd><StatusBadge status={op.status} label={ORDER_STATUS_LABELS[op.status]} /></dd>
              {op.status === "PAYE" ? (
                <>
                  <dt className="text-muted">Décaissé le</dt>
                  <dd>{dateFr(op.paidAt)} · O.D. {op.odReference}</dd>
                </>
              ) : null}
              {op.assistanceId ? (
                <>
                  <dt className="text-muted">Dossier lié</dt>
                  <dd><Link className="font-semibold text-brand-700 hover:underline dark:text-brand-300" href={`/espace/assistances/${op.assistanceId}`}>Voir le dossier d&apos;assistance</Link></dd>
                </>
              ) : null}
            </dl>
            <p className="mt-6 text-xs text-muted">Le bénéficiaire touche personnellement à la caisse contre reçu (art. 8 du règlement intérieur).</p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Signatures" description="Trésorier + Président ou Vice-président" />
          <ul className="space-y-4 p-5 text-sm">
            {[
              { label: ROLE_LABELS.TRESORIER, sig: sigs.find((x) => x.role === "TRESORIER") },
              { label: "Président ou Vice-président", sig: sigs.find((x) => x.role === "PRESIDENT" || x.role === "VICE_PRESIDENT") },
            ].map((row) => (
              <li key={row.label} className="flex gap-3">
                {row.sig ? <CheckCircle2 className="size-5 shrink-0 text-emerald-500" /> : <Circle className="size-5 shrink-0 text-muted" />}
                <div>
                  <p className="font-semibold">{row.label}</p>
                  <p className="text-xs text-muted">{row.sig ? `${row.sig.name} · ${ROLE_LABELS[row.sig.role]} · ${dateTimeFr(row.sig.signedAt)}` : "En attente"}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
