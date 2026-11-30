"use client";

import { ActionForm, FileField, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { declarePaymentAction } from "@/app/espace/cotisations/actions";

export function DeclareForm({ today, monthlyAmount, firstUnpaid }: { today: string; monthlyAmount: number; firstUnpaid?: string }) {
  return (
    <ActionForm action={declarePaymentAction} resetOnSuccess encType="multipart/form-data" className="grid gap-4 sm:grid-cols-2">
      <SelectField
        name="method"
        label="Moyen utilisé"
        required
        options={[
          { value: "ORANGE_MONEY", label: "Orange Money" },
          { value: "MTN_MOMO", label: "MTN Mobile Money" },
          { value: "VIREMENT", label: "Virement bancaire" },
          { value: "ESPECES", label: "Espèces remises au Trésorier" },
        ]}
      />
      <TextField name="reference" label="Référence de la transaction" required placeholder="Ex. MP261128.1032.A12345" hint="Figure dans le SMS de confirmation." />
      <TextField name="fromPeriod" type="month" label="Premier mois réglé" required defaultValue={firstUnpaid ?? today.slice(0, 7)} />
      <TextField name="toPeriod" type="month" label="Dernier mois réglé" hint={`${monthlyAmount} F CFA par mois`} />
      <TextField name="paidAt" type="date" label="Date du transfert" required defaultValue={today} max={today} />
      <FileField name="proof" label="Capture du SMS (facultatif)" accept=".png,.jpg,.jpeg,.webp,.pdf" />
      <div className="sm:col-span-2">
        <SubmitButton>Envoyer la déclaration</SubmitButton>
      </div>
    </ActionForm>
  );
}
