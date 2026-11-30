"use client";

import { useState } from "react";
import { ActionForm, CheckboxField, FileField, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { ASSISTANCE_TYPE_LABELS, fcfa } from "@/lib/format";
import { createAssistanceAction, createDelegationAction, decideAssistanceAction, reportDelegationAction } from "./actions";

type Opt = { value: string; label: string };

export function NewAssistanceForm({ members, family, today, canChooseMember }: { members: Opt[]; family: Opt[]; today: string; canChooseMember: boolean }) {
  const [type, setType] = useState("DECES_PARENT");
  return (
    <ActionForm action={createAssistanceAction} encType="multipart/form-data" className="grid gap-4 sm:grid-cols-2">
      {canChooseMember ? <SelectField name="memberId" label="Membre sinistré ou bénéficiaire" required placeholder="— Choisir —" options={members} className="sm:col-span-2" /> : null}
      <SelectField
        name="type"
        label="Événement"
        required
        value={type}
        onChange={(e) => setType(e.target.value)}
        options={Object.entries(ASSISTANCE_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
      />
      <TextField name="eventDate" type="date" label="Date de l'événement" required defaultValue={today} />
      <TextField
        name="concernedPerson"
        label="Personne concernée"
        list="ayants-droit"
        placeholder={type === "NAISSANCE" ? "Prénom de l'enfant" : type.startsWith("DECES") ? "Nom du défunt et lien" : "Précision"}
        className="sm:col-span-2"
      />
      <datalist id="ayants-droit">
        {family.map((f) => (
          <option key={f.value} value={f.label} />
        ))}
      </datalist>
      <TextField name="location" label="Lieu (cérémonie, inhumation…)" placeholder="Ex. Yaoundé, Éséka, Bafia" />
      <div className="flex items-end pb-1">
        <CheckboxField name="outsideYaounde" label="Cérémonie hors de Yaoundé" hint="Une délégation officielle peut être constituée." />
      </div>
      <TextareaField name="description" label="Informations utiles" rows={3} className="sm:col-span-2" />
      <FileField name="piece" label="Pièce officielle (lien de parenté)" hint="Acte de décès, de naissance, de mariage… PDF ou photo, 3 Mo max." />
      <FileField name="demande" label="Demande manuscrite (scan ou photo)" />
      <p className="text-xs text-muted sm:col-span-2">
        Article 12 du règlement intérieur : le Bureau répond sous 48 heures ouvrables après le dépôt. Les originaux peuvent être présentés au Bureau, qui en fait lui-même la photocopie.
      </p>
      <div className="sm:col-span-2">
        <SubmitButton size="lg">Déposer le dossier</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function DecisionForm({ id, proposed }: { id: string; proposed: number }) {
  const [decision, setDecision] = useState("APPROUVE");
  return (
    <ActionForm action={decideAssistanceAction} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <SelectField
        name="decision"
        label="Décision"
        value={decision}
        onChange={(e) => setDecision(e.target.value)}
        options={[
          { value: "APPROUVE", label: "Accorder l'assistance" },
          { value: "REJETE", label: "Refuser" },
        ]}
      />
      {decision === "APPROUVE" ? <TextField name="amountApproved" type="number" label="Montant accordé (F CFA)" defaultValue={String(proposed)} hint={`Barème : ${fcfa(proposed)}`} min={0} /> : null}
      <TextareaField name="decisionNote" label={decision === "REJETE" ? "Motif du refus" : "Message au membre"} rows={3} required={decision === "REJETE"} />
      <SubmitButton variant={decision === "APPROUVE" ? "success" : "danger"}>Enregistrer la décision</SubmitButton>
    </ActionForm>
  );
}

export function DelegationForm({ assistanceId, members, max, defaultTitle, destination, today }: { assistanceId: string; members: Opt[]; max: number; defaultTitle: string; destination: string; today: string }) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <ActionForm action={createDelegationAction} className="space-y-4">
      <input type="hidden" name="assistanceId" value={assistanceId} />
      <TextField name="title" label="Intitulé" required defaultValue={defaultTitle} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="destination" label="Destination" required defaultValue={destination} />
        <TextField name="departureDate" type="date" label="Date de départ" required defaultValue={today} />
        <SelectField name="leaderId" label="Chef de délégation" required placeholder="— Choisir —" options={members} />
        <TextField name="budget" type="number" label="Budget de déplacement (F CFA)" required defaultValue="0" min={0} />
      </div>
      <fieldset>
        <legend className="label">
          Membres de la délégation ({picked.length + 1} / {max} avec le chef)
        </legend>
        <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
          {members.map((m) => {
            const on = picked.includes(m.value);
            return (
              <label key={m.value} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                <input
                  type="checkbox"
                  name="memberIds"
                  value={m.value}
                  checked={on}
                  disabled={!on && picked.length + 1 >= max}
                  onChange={() => setPicked((p) => (on ? p.filter((x) => x !== m.value) : [...p, m.value]))}
                  className="size-4 accent-brand-700"
                />
                {m.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <SubmitButton>Constituer la délégation</SubmitButton>
    </ActionForm>
  );
}

export function ReportForm({ delegationId, assistanceId, budget }: { delegationId: string; assistanceId: string; budget: number }) {
  return (
    <ActionForm action={reportDelegationAction} className="space-y-4">
      <input type="hidden" name="delegationId" value={delegationId} />
      <input type="hidden" name="assistanceId" value={assistanceId} />
      <TextareaField name="report" label="Compte rendu de mission" required rows={5} hint="Déroulement, membres présents, message transmis à la famille." />
      <TextField name="amountSpent" type="number" label="Montant dépensé (F CFA)" required defaultValue={String(budget)} min={0} hint={`Budget alloué : ${fcfa(budget)}. Le reliquat est reversé à la caisse.`} />
      <SubmitButton>Déposer le compte rendu</SubmitButton>
    </ActionForm>
  );
}
