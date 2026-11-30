"use client";

import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { resetPasswordAction } from "../../actions";

export function ResetForm({ token }: { token: string }) {
  return (
    <ActionForm action={resetPasswordAction} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      <TextField name="password" type="password" label="Nouveau mot de passe" autoComplete="new-password" required />
      <TextField name="confirm" type="password" label="Confirmer le mot de passe" autoComplete="new-password" required />
      <SubmitButton size="lg" className="w-full">
        Enregistrer le mot de passe
      </SubmitButton>
    </ActionForm>
  );
}
