"use client";

import { useState } from "react";
import { Copy, Check, KeyRound, Link2 } from "lucide-react";
import { FormMessage, PendingProvider, SelectField, SubmitButton, TextField, CheckboxField, useActionForm } from "@/components/ui/form";
import { createAccountAction, resetLinkAction, updateAccountAction } from "./actions";
import { buttonClass } from "@/components/ui/button";

function CopyBox({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border border-border bg-surface-2 p-3">
      <p className="text-xs font-semibold text-muted">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 text-sm break-all">{value}</code>
        <button
          type="button"
          className={buttonClass("outline", "sm")}
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }}
          aria-label={`Copier ${label}`}
        >
          {done ? <Check className="size-4" /> : <Copy className="size-4" />}
        </button>
      </div>
    </div>
  );
}

export function CreateAccountForm({
  memberId,
  defaultEmail,
  defaultName,
  roles,
}: {
  memberId?: string;
  defaultEmail?: string | null;
  defaultName?: string;
  roles: { value: string; label: string }[];
}) {
  const { state, onSubmit, pending } = useActionForm(createAccountAction);
  const data = state?.ok ? (state.data as { email: string; temp: string; url: string }) : null;
  if (data) {
    return (
      <div className="space-y-3">
        <FormMessage ok message={state!.message!} />
        <CopyBox label="Adresse de connexion" value={data.url} />
        <CopyBox label="Identifiant" value={data.email} />
        <CopyBox label="Mot de passe provisoire" value={data.temp} />
        <p className="text-xs text-muted">À la première connexion, le membre devra choisir son propre mot de passe.</p>
      </div>
    );
  }
  return (
    <PendingProvider pending={pending}>
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {state?.message ? <FormMessage ok={state.ok} message={state.message} /> : null}
      {memberId ? <input type="hidden" name="memberId" value={memberId} /> : null}
      <TextField name="displayName" label="Nom affiché" required defaultValue={defaultName} />
      <TextField name="email" type="email" label="Adresse e-mail (identifiant)" required defaultValue={defaultEmail ?? ""} />
      <SelectField name="role" label="Rôle" required defaultValue="MEMBRE" options={roles} />
      <SubmitButton>
        <KeyRound className="size-4" /> Créer le compte
      </SubmitButton>
    </form>
    </PendingProvider>
  );
}

export function ResetLinkForm({ userId }: { userId: string }) {
  const { state, onSubmit, pending } = useActionForm(resetLinkAction);
  const link = state?.ok ? (state.data as { link: string }).link : null;
  return (
    <div className="space-y-3">
      <PendingProvider pending={pending}>
        <form onSubmit={onSubmit}>
          <input type="hidden" name="userId" value={userId} />
          <SubmitButton variant="outline" size="sm" pendingLabel="Génération…">
            <Link2 className="size-4" /> Générer un lien de réinitialisation
          </SubmitButton>
        </form>
      </PendingProvider>
      {state?.message && !state.ok ? <FormMessage message={state.message} /> : null}
      {link ? (
        <>
          <CopyBox label="Lien à transmettre (24 h, usage unique)" value={link} />
          <a
            className={buttonClass("success", "sm")}
            href={`https://wa.me/?text=${encodeURIComponent(`APECOV : voici votre lien pour choisir un nouveau mot de passe (valable 24 h) : ${link}`)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Envoyer par WhatsApp
          </a>
        </>
      ) : null}
    </div>
  );
}

export function UpdateAccountForm({ userId, role, isActive, roles }: { userId: string; role: string; isActive: boolean; roles: { value: string; label: string }[] }) {
  const { state, onSubmit, pending } = useActionForm(updateAccountAction);
  return (
    <PendingProvider pending={pending}>
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {state?.message ? <FormMessage ok={state.ok} message={state.message} /> : null}
      <input type="hidden" name="userId" value={userId} />
      <SelectField name="role" label="Rôle" defaultValue={role} options={roles} />
      <CheckboxField name="isActive" label="Compte actif" defaultChecked={isActive} hint="Décocher bloque immédiatement l'accès." />
      <SubmitButton variant="outline">Mettre à jour</SubmitButton>
    </form>
    </PendingProvider>
  );
}
