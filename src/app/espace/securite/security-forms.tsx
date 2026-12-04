"use client";

import Image from "next/image";
import { useActionState } from "react";
import { ShieldCheck } from "lucide-react";
import { ActionForm, FormMessage, PendingProvider, SubmitButton, TextField, useActionForm, type ActionState } from "@/components/ui/form";
import { changePasswordAction, confirmTwoFactorAction, disableOwnTwoFactorAction, startTwoFactorAction } from "./actions";

export function ChangePasswordForm() {
  return (
    <ActionForm action={changePasswordAction} className="max-w-md space-y-4" onSuccess={(s) => window.location.assign(String(s?.data?.next ?? "/espace"))}>
      <TextField name="current" type="password" label="Mot de passe actuel (ou provisoire)" required autoComplete="current-password" />
      <TextField name="password" type="password" label="Nouveau mot de passe" required minLength={10} maxLength={128} autoComplete="new-password" hint="10 caractères minimum, trois types parmi minuscules, majuscules, chiffres, symboles." />
      <TextField name="confirm" type="password" label="Confirmation" required autoComplete="new-password" />
      <SubmitButton>Changer le mot de passe</SubmitButton>
    </ActionForm>
  );
}

export function TwoFactorSetup({ enabled, mandatory = false }: { enabled: boolean; mandatory?: boolean }) {
  const [start, startAction] = useActionState<ActionState>(startTwoFactorAction, null);
  const { state: confirm, onSubmit: confirmSubmit, pending: confirmPending } = useActionForm(confirmTwoFactorAction);
  const { state: disable, onSubmit: disableSubmit, pending: disablePending } = useActionForm(disableOwnTwoFactorAction);
  const codes = confirm?.ok ? (confirm.data?.codes as string[]) : null;

  if (codes) {
    return (
      <div className="space-y-3">
        <FormMessage ok message="Double authentification activée. Conservez ces codes de secours hors ligne : chacun ne sert qu'une fois." />
        <ul className="grid grid-cols-2 gap-2 font-mono text-sm">
          {codes.map((c) => (
            <li key={c} className="rounded-lg bg-surface-2 px-3 py-2 text-center">{c}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (enabled && !disable?.ok) {
    return (
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="size-5" /> Activée : un code vous sera demandé à chaque connexion.
        </p>
        {mandatory ? (
          <p className="text-sm text-muted">
            Obligatoire pour votre fonction. En cas de perte du téléphone, connectez-vous avec un code de secours, puis demandez à l&apos;administrateur de réinitialiser la double
            authentification pour configurer le nouvel appareil.
          </p>
        ) : (
        <PendingProvider pending={disablePending}>
        <form onSubmit={disableSubmit} className="max-w-sm space-y-3">
          {disable?.message ? <FormMessage ok={disable.ok} message={disable.message} /> : null}
          <TextField name="current" type="password" label="Mot de passe" autoComplete="current-password" required />
          <TextField name="code" label="Code à 6 chiffres ou code de secours" inputMode="numeric" autoComplete="one-time-code" maxLength={20} required />
          <SubmitButton variant="outline">Désactiver</SubmitButton>
        </form>
        </PendingProvider>
        )}
      </div>
    );
  }
  const data = start?.ok ? (start.data as { qr: string; secret: string }) : null;
  if (!data) {
    return (
      <form action={startAction} className="space-y-3">
        {disable?.ok ? <FormMessage ok message={disable.message!} /> : null}
        <p className="text-sm text-muted">
          {mandatory
            ? "Obligatoire pour votre fonction : même si votre mot de passe fuit, personne ne pourra se connecter sans votre téléphone."
            : "Recommandé pour les membres du Bureau : même si votre mot de passe fuit, personne ne pourra se connecter sans votre téléphone."}
        </p>
        <SubmitButton>Configurer la double authentification</SubmitButton>
      </form>
    );
  }
  return (
    <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
      <div>
        <Image src={data.qr} alt="QR code à scanner avec l'application d'authentification" width={220} height={220} unoptimized className="rounded-xl border border-border bg-white" />
        <p className="mt-2 text-xs break-all text-muted">Clé manuelle : <code>{data.secret}</code></p>
      </div>
      <PendingProvider pending={confirmPending}>
      <form onSubmit={confirmSubmit} className="space-y-3">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Installez Google Authenticator, Microsoft Authenticator ou Aegis.</li>
          <li>Scannez le QR code.</li>
          <li>Saisissez le code à 6 chiffres affiché.</li>
        </ol>
        {confirm?.message ? <FormMessage ok={confirm.ok} message={confirm.message} /> : null}
        <TextField name="code" label="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
        <SubmitButton>Activer</SubmitButton>
      </form>
      </PendingProvider>
    </div>
  );
}
