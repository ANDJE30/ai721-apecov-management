"use client";

import { ActionForm, SelectField, SubmitButton, TextField, type ActionState } from "@/components/ui/form";
import { RELATION_LABELS } from "@/lib/format";

export function FamilyForm({ action, memberId }: { action: (p: ActionState, f: FormData) => Promise<ActionState>; memberId: string }) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-4">
      <input type="hidden" name="memberId" value={memberId} />
      <TextField name="fullName" label="Nom complet" required />
      <SelectField name="relation" label="Lien de parenté" required options={Object.entries(RELATION_LABELS).map(([value, label]) => ({ value, label }))} />
      <TextField name="birthDate" type="date" label="Date de naissance" />
      <SubmitButton>Ajouter</SubmitButton>
    </ActionForm>
  );
}
