"use client";

import { ActionForm, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { POSITION_LABELS } from "@/lib/format";
import { addMandateAction, endMandateAction, saveTeamAction } from "./actions";

type Opt = { value: string; label: string };

export function MandateForm({ members, today }: { members: Opt[]; today: string }) {
  return (
    <ActionForm action={addMandateAction} className="grid gap-4 sm:grid-cols-2">
      <SelectField name="memberId" label="Membre" required placeholder="— Choisir —" options={members} className="sm:col-span-2" />
      <SelectField name="position" label="Fonction" required options={Object.entries(POSITION_LABELS).map(([value, label]) => ({ value, label }))} />
      <TextField name="title" label="Intitulé précis (facultatif)" placeholder="Ex. Délégué aux affaires sociales" />
      <TextField name="startDate" type="date" label="Début du mandat" required defaultValue={today} />
      <TextField name="endDate" type="date" label="Fin prévue" hint="Mandat du BEX : 2 ans renouvelable" />
      <div className="sm:col-span-2"><SubmitButton>Enregistrer</SubmitButton></div>
    </ActionForm>
  );
}

export function EndMandateForm({ id, today }: { id: string; today: string }) {
  return (
    <ActionForm action={endMandateAction} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <TextField name="endDate" type="date" label="Date de fin" required defaultValue={today} />
      <SubmitButton variant="danger">Clôturer le mandat</SubmitButton>
    </ActionForm>
  );
}

export function TeamForm({ members, team }: { members: Opt[]; team?: { id: string; name: string; description: string | null; captainId: string | null; viceCaptainId: string | null } }) {
  return (
    <ActionForm action={saveTeamAction} className="space-y-4">
      {team ? <input type="hidden" name="id" value={team.id} /> : null}
      <TextField name="name" label="Nom de l'équipe" required defaultValue={team?.name} />
      <TextareaField name="description" label="Mission / secteur" rows={2} defaultValue={team?.description ?? ""} />
      <SelectField name="captainId" label="Capitaine" placeholder="—" options={members} defaultValue={team?.captainId ?? ""} />
      <SelectField name="viceCaptainId" label="Vice-capitaine" placeholder="—" options={members} defaultValue={team?.viceCaptainId ?? ""} />
      <SubmitButton>Enregistrer</SubmitButton>
    </ActionForm>
  );
}
