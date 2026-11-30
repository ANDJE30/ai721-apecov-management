"use client";

import { ActionForm, FileField, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { DOC_CATEGORY_LABELS, VISIBILITY_LABELS } from "@/lib/format";
import { uploadDocumentAction } from "./actions";

export function UploadForm() {
  return (
    <ActionForm action={uploadDocumentAction} resetOnSuccess encType="multipart/form-data" className="space-y-4">
      <TextField name="title" label="Titre" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="category" label="Catégorie" options={Object.entries(DOC_CATEGORY_LABELS).map(([value, label]) => ({ value, label }))} />
        <SelectField name="visibility" label="Visibilité" defaultValue="MEMBRES" options={Object.entries(VISIBILITY_LABELS).map(([value, label]) => ({ value, label }))} />
      </div>
      <TextareaField name="description" label="Description" rows={2} />
      <FileField name="file" label="Fichier" required />
      <SubmitButton>Archiver</SubmitButton>
    </ActionForm>
  );
}
