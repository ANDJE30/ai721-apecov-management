"use client";

import { ActionForm, CheckboxField, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { POSITION_LABELS } from "@/lib/format";
import { addCandidateAction, castVoteAction, createElectionAction } from "./actions";

export function ElectionForm() {
  return (
    <ActionForm action={createElectionAction} className="grid gap-4 sm:grid-cols-2">
      <TextField name="title" label="Intitulé" required className="sm:col-span-2" />
      <SelectField name="position" label="Poste à pourvoir" placeholder="— Autre scrutin —" options={Object.entries(POSITION_LABELS).map(([value, label]) => ({ value, label }))} className="sm:col-span-2" />
      <TextField name="startsAt" type="datetime-local" label="Ouverture" required />
      <TextField name="endsAt" type="datetime-local" label="Clôture" required />
      <TextareaField name="description" label="Description" rows={3} className="sm:col-span-2" />
      <CheckboxField name="onlyInGoodStanding" label="Réservé aux membres en règle" defaultChecked className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <SubmitButton>Créer le scrutin</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function CandidateForm({ electionId, members }: { electionId: string; members: { value: string; label: string }[] }) {
  return (
    <ActionForm action={addCandidateAction} resetOnSuccess className="space-y-4">
      <input type="hidden" name="electionId" value={electionId} />
      <SelectField name="memberId" label="Candidat" required placeholder="— Choisir —" options={members} />
      <TextareaField name="statement" label="Profession de foi (courte)" rows={2} />
      <SubmitButton variant="outline">Ajouter le candidat</SubmitButton>
    </ActionForm>
  );
}

export function BallotForm({ electionId, candidates }: { electionId: string; candidates: { id: string; name: string; statement: string | null }[] }) {
  return (
    <ActionForm action={castVoteAction} className="space-y-3">
      <input type="hidden" name="electionId" value={electionId} />
      {candidates.map((c) => (
        <label key={c.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 hover:border-brand-300 has-[:checked]:border-teal-500 has-[:checked]:bg-cyan-50 dark:has-[:checked]:bg-cyan-950/30">
          <input type="radio" name="choice" value={c.id} required className="mt-1 size-4 accent-teal-600" />
          <span>
            <span className="block font-semibold">{c.name}</span>
            {c.statement ? <span className="block text-sm text-muted">{c.statement}</span> : null}
          </span>
        </label>
      ))}
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border p-4 has-[:checked]:border-teal-500">
        <input type="radio" name="choice" value="BLANC" className="size-4 accent-teal-600" />
        <span className="text-sm">Vote blanc</span>
      </label>
      <SubmitButton size="lg" className="w-full">Voter</SubmitButton>
      <p className="text-center text-xs text-muted">Un seul vote par membre, définitif et anonyme.</p>
    </ActionForm>
  );
}
