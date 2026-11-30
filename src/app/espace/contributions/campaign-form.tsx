"use client";

import { ActionForm, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { CAMPAIGN_TYPE_LABELS } from "@/lib/format";
import { createCampaignAction } from "./actions";

export function CampaignForm({ members }: { members: { value: string; label: string }[] }) {
  return (
    <ActionForm action={createCampaignAction} className="grid gap-4 sm:grid-cols-2">
      <TextField name="title" label="Intitulé" required className="sm:col-span-2" placeholder="Ex. Soutien à M. X (hospitalisation)" />
      <SelectField name="type" label="Nature" required options={Object.entries(CAMPAIGN_TYPE_LABELS).map(([value, label]) => ({ value, label }))} className="sm:col-span-2" />
      <SelectField name="beneficiaryMemberId" label="Bénéficiaire (membre)" placeholder="— Non-membre —" options={members} />
      <TextField name="beneficiaryName" label="ou bénéficiaire non-membre" />
      <TextField name="amountPerMember" type="number" label="Montant suggéré par personne (F CFA)" min={0} />
      <TextField name="targetAmount" type="number" label="Objectif (F CFA)" min={0} />
      <TextareaField name="description" label="Description" rows={3} className="sm:col-span-2" hint="Article 11 RI : les contributions volontaires sont ouvertes à tout le personnel du collège, membre ou non." />
      <div className="sm:col-span-2">
        <SubmitButton>Ouvrir la campagne</SubmitButton>
      </div>
    </ActionForm>
  );
}
