"use client";

import { useState } from "react";
import Link from "next/link";
import { ActionForm, SelectField, SubmitButton, TextField, TextareaField, type ActionState } from "@/components/ui/form";
import { PAYMENT_METHOD_LABELS, PAYMENT_TYPE_LABELS } from "@/lib/format";
import { recordPaymentAction } from "./actions";

type Opt = { value: string; label: string };

export function PaymentForm({
  members,
  campaigns,
  fines,
  monthlyAmount,
  today,
  defaultMemberId,
  defaultType = "COTISATION",
  defaultCampaignId,
}: {
  members: Opt[];
  campaigns: (Opt & { amount: number | null })[];
  fines: (Opt & { memberId: string; amount: number })[];
  monthlyAmount: number;
  today: string;
  defaultMemberId?: string;
  defaultType?: string;
  defaultCampaignId?: string;
}) {
  const [type, setType] = useState(defaultType);
  const [memberId, setMemberId] = useState(defaultMemberId ?? "");
  const [receipt, setReceipt] = useState<string | null>(null);
  const memberFines = fines.filter((f) => f.memberId === memberId);
  const defaultAmount =
    type === "COTISATION" ? monthlyAmount : type === "AMENDE" ? memberFines[0]?.amount ?? 0 : campaigns.find((c) => c.value === defaultCampaignId)?.amount ?? "";
  return (
    <ActionForm
      action={recordPaymentAction as (p: ActionState, f: FormData) => Promise<ActionState>}
      className="grid gap-4 sm:grid-cols-2"
      onSuccess={(s) => setReceipt((s?.data?.receiptId as string) ?? null)}
    >
      {receipt ? (
        <p className="text-sm sm:col-span-2">
          <Link href={`/espace/recus/${receipt}`} className="font-semibold text-brand-700 underline dark:text-brand-300">
            Ouvrir le reçu
          </Link>
        </p>
      ) : null}
      <SelectField
        name="type"
        label="Nature"
        required
        value={type}
        onChange={(e) => setType(e.target.value)}
        options={Object.entries(PAYMENT_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
        className="sm:col-span-2"
      />
      <SelectField name="memberId" label="Membre" placeholder="— Non-membre —" value={memberId} onChange={(e) => setMemberId(e.target.value)} options={members} className="sm:col-span-2" />
      {!memberId ? <TextField name="payerName" label="Nom du payeur (non-membre)" className="sm:col-span-2" hint="Personnel du collège non adhérent, donateur…" /> : null}
      {type === "COTISATION" ? (
        <>
          <TextField name="fromPeriod" type="month" label="Premier mois réglé" required defaultValue={today.slice(0, 7)} />
          <TextField name="toPeriod" type="month" label="Dernier mois réglé" hint="Laisser vide pour un seul mois" />
        </>
      ) : null}
      {type.startsWith("CONTRIBUTION") ? (
        <SelectField name="campaignId" label="Campagne (main levée)" placeholder="—" defaultValue={defaultCampaignId} options={campaigns} className="sm:col-span-2" />
      ) : null}
      {type === "AMENDE" ? (
        <SelectField name="fineId" label="Amende réglée" placeholder={memberFines.length ? "—" : "Aucune amende impayée"} options={memberFines} className="sm:col-span-2" />
      ) : null}
      <TextField key={`${type}-${memberId}`} name="amount" type="number" label={type === "COTISATION" ? "Montant par mois (F CFA)" : "Montant (F CFA)"} required defaultValue={String(defaultAmount)} min={1} />
      <SelectField name="method" label="Mode de paiement" required options={Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }))} />
      <TextField name="reference" label="Référence (transaction, chèque…)" />
      <TextField name="paidAt" type="date" label="Date du paiement" required defaultValue={today} max={today} />
      <TextareaField name="notes" label="Observation" rows={2} className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <SubmitButton>Enregistrer et générer le reçu</SubmitButton>
      </div>
    </ActionForm>
  );
}
