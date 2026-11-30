"use client";

import { ActionForm, SelectField, SubmitButton, TextField, TextareaField } from "@/components/ui/form";
import { TX_CATEGORY_LABELS } from "@/lib/format";
import { addBudgetLineAction, createBudgetAction, createOrderAction, payOrderAction, rejectOrderAction, voteBudgetAction } from "./actions";

const cats = Object.entries(TX_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));

export function OrderForm({ budgetLines }: { budgetLines: { value: string; label: string }[] }) {
  return (
    <ActionForm action={createOrderAction} className="grid gap-4 sm:grid-cols-2">
      <TextField name="beneficiary" label="Bénéficiaire (touche personnellement contre reçu)" required className="sm:col-span-2" />
      <TextareaField name="purpose" label="Objet de la dépense" required rows={2} className="sm:col-span-2" />
      <TextField name="amount" type="number" label="Montant (F CFA)" required min={1} />
      <SelectField name="category" label="Catégorie" required defaultValue="FONCTIONNEMENT" options={cats} />
      {budgetLines.length ? <SelectField name="budgetLineId" label="Ligne budgétaire" placeholder="—" options={budgetLines} className="sm:col-span-2" /> : null}
      <div className="sm:col-span-2">
        <SubmitButton>Créer et soumettre à signature</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function PayForm({ id, today }: { id: string; today: string }) {
  return (
    <ActionForm action={payOrderAction} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <TextField name="odReference" label="Référence de l'O.D. du Principal" required hint="En l'absence du Principal : signé par le Vice-Principal ou le Comptable (art. 8 RI)." />
      <TextField name="paidOn" type="date" label="Date du décaissement" required defaultValue={today} max={today} />
      <SubmitButton variant="success">Enregistrer le décaissement</SubmitButton>
    </ActionForm>
  );
}

export function RejectOrderForm({ id }: { id: string }) {
  return (
    <ActionForm action={rejectOrderAction} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <TextareaField name="reason" label="Motif du rejet" required rows={3} />
      <SubmitButton variant="danger">Rejeter l&apos;ordre</SubmitButton>
    </ActionForm>
  );
}

export function BudgetForm({ suggested }: { suggested: string }) {
  return (
    <ActionForm action={createBudgetAction} className="space-y-4">
      <TextField name="fiscalYear" label="Exercice" required defaultValue={suggested} placeholder="2026-2027" />
      <TextField name="label" label="Intitulé" required defaultValue={`Budget de l'exercice ${suggested}`} />
      <SubmitButton>Créer le projet de budget</SubmitButton>
    </ActionForm>
  );
}

export function BudgetLineForm({ budgetId }: { budgetId: string }) {
  return (
    <ActionForm action={addBudgetLineAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="budgetId" value={budgetId} />
      <SelectField name="direction" label="Sens" options={[{ value: "RECETTE", label: "Recette" }, { value: "DEPENSE", label: "Dépense" }]} />
      <SelectField name="category" label="Catégorie" options={cats} />
      <TextField name="label" label="Libellé" required />
      <TextField name="plannedAmount" type="number" label="Montant prévu (F CFA)" required min={0} />
      <div className="sm:col-span-2">
        <SubmitButton variant="outline">Ajouter la ligne</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function VoteBudgetForm({ id, today }: { id: string; today: string }) {
  return (
    <ActionForm action={voteBudgetAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <TextField name="votedAt" type="date" label="Date du vote en AG" defaultValue={today} />
      <SubmitButton variant="success">Marquer comme voté</SubmitButton>
    </ActionForm>
  );
}
