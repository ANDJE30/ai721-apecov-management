"use client";

import { ActionForm, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/format";
import type { ActionState } from "@/components/ui/form";

type Member = Partial<Record<string, string | null>>;

const opt = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

export function MemberForm({
  action,
  member,
  teams,
  submitLabel,
}: {
  action: (p: ActionState, f: FormData) => Promise<ActionState>;
  member?: Member;
  teams: { value: string; label: string }[];
  submitLabel: string;
}) {
  const v = (k: string) => member?.[k] ?? "";
  return (
    <ActionForm action={action} className="space-y-8">
      {member?.id ? <input type="hidden" name="id" value={member.id} /> : null}
      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">Identité</legend>
        <TextField name="firstName" label="Prénom(s)" required defaultValue={v("firstName")} />
        <TextField name="lastName" label="Nom" required defaultValue={v("lastName")} />
        <SelectField name="gender" label="Sexe" defaultValue={v("gender")} placeholder="—" options={[{ value: "M", label: "Masculin" }, { value: "F", label: "Féminin" }]} />
        <TextField name="birthDate" type="date" label="Date de naissance" defaultValue={v("birthDate")} />
        <TextField name="phone" label="Téléphone" inputMode="tel" defaultValue={v("phone")} placeholder="6 77 00 00 00" pattern="\+?[0-9 ]{8,20}" title="Numéro de 8 à 20 chiffres, par exemple 6 77 00 00 00" />
        <TextField name="whatsapp" label="WhatsApp" inputMode="tel" defaultValue={v("whatsapp")} pattern="\+?[0-9 ]{8,20}" title="Numéro de 8 à 20 chiffres, par exemple 6 77 00 00 00" />
        <TextField name="email" type="email" label="E-mail" defaultValue={v("email")} />
        <TextField name="address" label="Adresse / quartier" defaultValue={v("address")} className="lg:col-span-2" />
        <TextField name="emergencyContact" label="Personne à prévenir" defaultValue={v("emergencyContact")} hint="Nom et téléphone" className="sm:col-span-2 lg:col-span-3" />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">Situation au collège et dans l&apos;association</legend>
        <TextField name="collegeFunction" label="Fonction au collège" defaultValue={v("collegeFunction")} />
        <TextField name="department" label="Service / département" defaultValue={v("department")} />
        <SelectField name="emiTeamId" label="Équipe mobile (EMI)" defaultValue={v("emiTeamId")} placeholder="Aucune" options={teams} />
        <SelectField name="category" label="Catégorie" required defaultValue={v("category") || "ORDINAIRE"} options={opt(CATEGORY_LABELS)} />
        <SelectField name="status" label="Statut" required defaultValue={v("status") || "ACTIF"} options={opt(STATUS_LABELS)} />
        <TextField name="joinDate" type="date" label="Date d'entrée" required defaultValue={v("joinDate")} hint="Sert au calcul de l'ancienneté" />
        <TextField name="leftDate" type="date" label="Date de départ" defaultValue={v("leftDate")} />
        <TextareaField name="notes" label="Observations internes" defaultValue={v("notes")} rows={3} className="sm:col-span-2" />
      </fieldset>
      <div className="flex gap-3">
        <SubmitButton size="lg">{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}
