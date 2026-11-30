"use client";

import { ActionForm, CheckboxField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { saveEventAction, savePostAction } from "./actions";

export function PostForm({ post }: { post?: { id: string; title: string; excerpt: string | null; body: string; isPublic: boolean; pinned: boolean; publishedAt: Date | null } }) {
  return (
    <ActionForm action={savePostAction} resetOnSuccess={!post} className="space-y-4">
      {post ? <input type="hidden" name="id" value={post.id} /> : null}
      <TextField name="title" label="Titre" required defaultValue={post?.title} />
      <TextField name="excerpt" label="Chapeau (résumé d'une phrase)" defaultValue={post?.excerpt ?? ""} />
      <TextareaField name="body" label="Texte" required rows={10} defaultValue={post?.body} hint="Séparez les paragraphes par une ligne vide." />
      <div className="grid gap-3 sm:grid-cols-3">
        <CheckboxField name="isPublic" label="Visible sur la vitrine" defaultChecked={post ? post.isPublic : true} />
        <CheckboxField name="pinned" label="Épingler en tête" defaultChecked={post?.pinned} />
        <CheckboxField name="publish" label="Publier" defaultChecked={post ? Boolean(post.publishedAt) : true} />
      </div>
      <SubmitButton>Enregistrer</SubmitButton>
    </ActionForm>
  );
}

export function EventForm() {
  return (
    <ActionForm action={saveEventAction} resetOnSuccess className="space-y-4">
      <TextField name="title" label="Intitulé" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="startsAt" type="datetime-local" label="Date et heure" required />
        <TextField name="location" label="Lieu" defaultValue="Collège Vogt" />
      </div>
      <TextareaField name="description" label="Description" rows={2} />
      <CheckboxField name="isPublic" label="Afficher dans l'agenda public" defaultChecked />
      <SubmitButton>Ajouter</SubmitButton>
    </ActionForm>
  );
}
