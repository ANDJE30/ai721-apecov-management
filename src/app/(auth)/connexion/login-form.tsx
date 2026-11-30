"use client";

import { LogIn } from "lucide-react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { loginAction } from "../actions";

export function LoginForm({ suite }: { suite: string }) {
  return (
    <ActionForm action={loginAction} className="mt-6 space-y-4">
      <input type="hidden" name="suite" value={suite} />
      <TextField name="email" type="email" label="Adresse e-mail" autoComplete="username" required inputMode="email" placeholder="prenom.nom@exemple.cm" />
      <TextField name="password" type="password" label="Mot de passe" autoComplete="current-password" required />
      <SubmitButton size="lg" className="w-full" pendingLabel="Vérification…">
        <LogIn className="size-4" /> Se connecter
      </SubmitButton>
    </ActionForm>
  );
}
