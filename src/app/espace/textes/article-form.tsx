"use client";

import { ActionForm, CheckboxField, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { saveArticleAction } from "./actions";

type Article = { id: string; doc: string; section: string | null; number: string; heading: string | null; body: string; isComplete: boolean; sortOrder: number };

export function ArticleForm({ article, doc }: { article?: Article; doc?: string }) {
  return (
    <ActionForm action={saveArticleAction} className="space-y-4">
      {article ? <input type="hidden" name="id" value={article.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField name="doc" label="Texte" defaultValue={article?.doc ?? doc ?? "STATUTS"} options={[{ value: "STATUTS", label: "Statuts" }, { value: "REGLEMENT", label: "Règlement intérieur" }]} />
        <TextField name="number" label="Numéro d'article" required defaultValue={article?.number} />
        <TextField name="sortOrder" type="number" label="Ordre d'affichage" defaultValue={article ? String(article.sortOrder) : ""} />
      </div>
      <TextField name="section" label="Titre / chapitre" defaultValue={article?.section ?? ""} placeholder="TITRE II : DE L'ASSOCIATION ET DU FONCTIONNEMENT" />
      <TextField name="heading" label="Intitulé de l'article" defaultValue={article?.heading ?? ""} />
      <TextareaField
        name="body"
        label="Texte"
        required
        rows={14}
        defaultValue={article?.body}
        hint="Une ligne commençant par « - » devient une puce ; « a. », « b. »… un alinéa ; une ligne vide sépare les paragraphes ; [texte entre crochets] s'affiche comme note."
      />
      <CheckboxField name="isComplete" label="Article complet et conforme à la brochure" defaultChecked={article?.isComplete ?? true} />
      <SubmitButton>Enregistrer et publier</SubmitButton>
    </ActionForm>
  );
}
