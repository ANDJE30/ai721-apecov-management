"use client";

import { useState } from "react";
import { ActionForm, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { SANCTION_LABELS } from "@/lib/format";
import { createFineAction, createSanctionAction } from "./actions";

type Opt = { value: string; label: string };

export function FineForm({ members, today, amounts }: { members: Opt[]; today: string; amounts: { death: number; other: number } }) {
  const [preset, setPreset] = useState("other");
  return (
    <ActionForm action={createFineAction} className="grid gap-4 sm:grid-cols-2">
      <SelectField name="memberId" label="Membre" required placeholder="— Choisir —" options={members} className="sm:col-span-2" />
      <SelectField
        name="preset"
        label="Motif type (art. 13 RI)"
        value={preset}
        onChange={(e) => setPreset(e.target.value)}
        options={[
          { value: "death", label: `Absence au décès d'un membre (${amounts.death} F)` },
          { value: "other", label: `Absence dans les autres cas (${amounts.other} F)` },
          { value: "free", label: "Autre motif" },
        ]}
        className="sm:col-span-2"
      />
      <TextField key={`r-${preset}`} name="reason" label="Motif" required className="sm:col-span-2" defaultValue={preset === "death" ? "Absence non justifiée aux obsèques d'un membre (art. 13 RI)" : preset === "other" ? "Absence non justifiée à une cérémonie (art. 13 RI)" : ""} />
      <TextField key={`a-${preset}`} name="amount" type="number" label="Montant (F CFA)" required defaultValue={String(preset === "death" ? amounts.death : preset === "other" ? amounts.other : "")} min={1} />
      <TextField name="issuedAt" type="date" label="Date" required defaultValue={today} />
      <div className="sm:col-span-2"><SubmitButton>Infliger l&apos;amende</SubmitButton></div>
    </ActionForm>
  );
}

export function SanctionForm({ members, today }: { members: Opt[]; today: string }) {
  return (
    <ActionForm action={createSanctionAction} className="grid gap-4 sm:grid-cols-2">
      <SelectField name="memberId" label="Membre" required placeholder="— Choisir —" options={members} className="sm:col-span-2" />
      <SelectField name="type" label="Sanction" required options={Object.entries(SANCTION_LABELS).map(([value, label]) => ({ value, label }))} />
      <SelectField name="decidedBy" label="Décidée par" options={[{ value: "BEX", label: "Bureau exécutif" }, { value: "AG", label: "Assemblée générale" }]} />
      <TextField name="startDate" type="date" label="Prise d'effet" required defaultValue={today} />
      <TextField name="endDate" type="date" label="Fin" hint="Déchéance : 5 ans maximum" />
      <TextField name="amount" type="number" label="Somme retenue (si retenue à la source)" min={0} className="sm:col-span-2" />
      <TextareaField name="reason" label="Motifs et référence de la délibération" required rows={3} className="sm:col-span-2" />
      <div className="sm:col-span-2"><SubmitButton variant="danger">Enregistrer la sanction</SubmitButton></div>
    </ActionForm>
  );
}
