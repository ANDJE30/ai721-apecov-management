"use client";

import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { verifyTwoFactorAction } from "../../actions";

export function TwoFactorForm({ suite }: { suite: string }) {
  return (
    <ActionForm action={verifyTwoFactorAction} className="mt-6 space-y-4">
      <input type="hidden" name="suite" value={suite} />
      <TextField name="code" label="Code de vérification" autoComplete="one-time-code" inputMode="numeric" required autoFocus maxLength={20} />
      <SubmitButton size="lg" className="w-full" pendingLabel="Vérification…">
        Valider
      </SubmitButton>
    </ActionForm>
  );
}
