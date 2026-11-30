"use client";

import { ActionForm, SelectField, SubmitButton, TextareaField, TextField } from "@/components/ui/form";
import { CONDITION_LABELS } from "@/lib/format";
import { saveAssetAction } from "./actions";

type Asset = Record<string, string | number | null>;

export function AssetForm({ asset, nextCode }: { asset?: Asset; nextCode?: string }) {
  const v = (k: string) => (asset?.[k] === null || asset?.[k] === undefined ? "" : String(asset[k]));
  return (
    <ActionForm action={saveAssetAction} className="grid gap-4 sm:grid-cols-2">
      {asset ? <input type="hidden" name="id" value={v("id")} /> : null}
      <TextField name="code" label="Code d'inventaire" required defaultValue={v("code") || nextCode} />
      <TextField name="name" label="Désignation" required defaultValue={v("name")} />
      <TextField name="category" label="Catégorie" required defaultValue={v("category")} placeholder="Mobilier, équipement…" />
      <TextField name="quantity" type="number" label="Quantité" required defaultValue={v("quantity") || "1"} min={0} />
      <TextField name="acquisitionDate" type="date" label="Date d'acquisition" defaultValue={v("acquisitionDate")} />
      <TextField name="value" type="number" label="Valeur d'acquisition (F CFA)" defaultValue={v("value")} min={0} />
      <SelectField name="condition" label="État" defaultValue={v("condition") || "BON"} options={Object.entries(CONDITION_LABELS).map(([value, label]) => ({ value, label }))} />
      <TextField name="location" label="Emplacement" defaultValue={v("location")} />
      <TextField name="custodian" label="Gardien / responsable" defaultValue={v("custodian")} className="sm:col-span-2" />
      <TextareaField name="notes" label="Observations" rows={2} defaultValue={v("notes")} className="sm:col-span-2" />
      <div className="sm:col-span-2"><SubmitButton>Enregistrer</SubmitButton></div>
    </ActionForm>
  );
}
