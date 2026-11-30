"use client";

import { ActionForm, CheckboxField, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { MEETING_STATUS_LABELS, MEETING_TYPE_LABELS } from "@/lib/format";
import { addDecisionAction, createMeetingAction, saveAttendanceAction, saveMinutesAction } from "./actions";

export function MeetingForm() {
  return (
    <ActionForm action={createMeetingAction} className="grid gap-4 sm:grid-cols-2">
      <SelectField name="type" label="Type" required options={Object.entries(MEETING_TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
      <TextField name="scheduledAt" type="datetime-local" label="Date et heure" required />
      <TextField name="title" label="Intitulé" required className="sm:col-span-2" />
      <TextField name="location" label="Lieu" required defaultValue="Salle des actes, Collège Vogt" className="sm:col-span-2" hint="Article 12 des statuts : l'AG tient toutes ses assises au Collège Vogt." />
      <TextareaField name="agenda" label="Ordre du jour" rows={5} className="sm:col-span-2" placeholder={"1. …\n2. …"} />
      <CheckboxField name="notify" label="Envoyer la convocation dans l'application" defaultChecked className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <SubmitButton>Planifier la réunion</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function AttendanceForm({ meetingId, rows }: { meetingId: string; rows: { id: string; name: string; status?: string }[] }) {
  return (
    <ActionForm action={saveAttendanceAction} className="space-y-4">
      <input type="hidden" name="meetingId" value={meetingId} />
      <div className="max-h-[28rem] divide-y divide-border overflow-y-auto rounded-xl border border-border">
        {rows.map((r) => (
          <fieldset key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
            <legend className="sr-only">{r.name}</legend>
            <span className="font-medium">{r.name}</span>
            <span className="flex gap-1">
              {[
                ["PRESENT", "Présent", "peer-checked:bg-emerald-600"],
                ["EXCUSE", "Excusé", "peer-checked:bg-amber-500"],
                ["ABSENT", "Absent", "peer-checked:bg-red-600"],
              ].map(([v, l, c]) => (
                <label key={v} className="cursor-pointer">
                  <input type="radio" name={`att_${r.id}`} value={v} defaultChecked={(r.status ?? "ABSENT") === v} className="peer sr-only" />
                  <span className={`block rounded-lg border border-border px-2.5 py-1 text-xs font-semibold peer-checked:border-transparent peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-500 ${c}`}>{l}</span>
                </label>
              ))}
            </span>
          </fieldset>
        ))}
      </div>
      <SubmitButton>Enregistrer la feuille de présence</SubmitButton>
    </ActionForm>
  );
}

export function MinutesForm({ meetingId, minutes, status }: { meetingId: string; minutes: string; status: string }) {
  return (
    <ActionForm action={saveMinutesAction} className="space-y-4">
      <input type="hidden" name="meetingId" value={meetingId} />
      <SelectField name="status" label="État de la réunion" defaultValue={status} options={Object.entries(MEETING_STATUS_LABELS).map(([value, label]) => ({ value, label }))} />
      <TextareaField name="minutes" label="Compte rendu" defaultValue={minutes} rows={12} hint="Le Secrétaire général l'établit en trois exemplaires : affiché, adressé au Président d'honneur, archivé (art. 5 RI)." />
      <SubmitButton>Enregistrer</SubmitButton>
    </ActionForm>
  );
}

export function DecisionForm({ meetingId, members }: { meetingId: string; members: { value: string; label: string }[] }) {
  return (
    <ActionForm action={addDecisionAction} resetOnSuccess className="space-y-4">
      <input type="hidden" name="meetingId" value={meetingId} />
      <TextareaField name="text" label="Décision" required rows={2} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="responsibleId" label="Responsable" placeholder="—" options={members} />
        <TextField name="dueDate" type="date" label="Échéance" />
      </div>
      <SubmitButton variant="outline">Ajouter au suivi</SubmitButton>
    </ActionForm>
  );
}
