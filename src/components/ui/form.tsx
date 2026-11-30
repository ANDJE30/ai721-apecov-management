"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { CheckCircle2, AlertTriangle, Loader2, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { buttonClass, type ButtonVariant } from "./button";
import { useModal } from "./modal";

export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string[] | undefined>;
  data?: Record<string, unknown>;
} | null;

type ServerAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

const ErrorsCtx = createContext<Record<string, string[] | undefined>>({});
const PendingCtx = createContext(false);

/**
 * Soumission sans réinitialisation automatique : React 19 vide le formulaire après une action
 * passée à `action=`, ce qui ferait perdre la saisie en cas d'erreur de validation.
 */
export function useActionForm(action: ServerAction, opts: { inline?: boolean } = {}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const [clientErrors, setClientErrors] = useState<Record<string, string[]>>({});
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    // Validation dans le navigateur avant tout envoi (le serveur revalide toujours).
    const errors = validateForm(form);
    if (Object.keys(errors).length) {
      if (opts.inline) {
        setClientErrors(errors);
        const first = form.querySelector<HTMLElement>(`[name="${CSS.escape(Object.keys(errors)[0])}"]`);
        first?.focus();
      } else {
        form.reportValidity();
      }
      return;
    }
    setClientErrors({});
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(form, submitter);
    startTransition(() => dispatch(fd));
  };
  const onInput = (e: React.FormEvent<HTMLFormElement>) => {
    const name = (e.target as HTMLInputElement).name;
    if (name && clientErrors[name]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };
  return { state, onSubmit, onInput, pending, clientErrors };
}

type Validatable = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Message français pour un champ invalide selon l'API de validation du navigateur. */
export function validityMessage(el: Validatable): string | null {
  const v = el.validity;
  if (v.valid) return null;
  const type = (el as HTMLInputElement).type;
  if (v.valueMissing) return type === "checkbox" ? "Cochez cette case pour continuer." : type === "file" ? "Fichier requis." : "Champ obligatoire.";
  if (v.typeMismatch) return type === "email" ? "Adresse e-mail invalide (exemple : nom@exemple.cm)." : "Format invalide.";
  if (v.patternMismatch) return el.title || "Format invalide.";
  if (v.tooShort) return `${(el as HTMLInputElement).minLength} caractères minimum.`;
  if (v.tooLong) return `${(el as HTMLInputElement).maxLength} caractères maximum.`;
  if (v.rangeUnderflow) return `Valeur minimale : ${(el as HTMLInputElement).min}.`;
  if (v.rangeOverflow) return `Valeur maximale : ${(el as HTMLInputElement).max}.`;
  if (v.stepMismatch) return "Nombre entier attendu.";
  return "Valeur invalide.";
}

function validateForm(form: HTMLFormElement): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const el of Array.from(form.elements) as Validatable[]) {
    if (!el.name || el.disabled || !("validity" in el)) continue;
    const msg = validityMessage(el);
    if (msg && !errors[el.name]) errors[el.name] = [msg];
  }
  return errors;
}

export function PendingProvider({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return <PendingCtx.Provider value={pending}>{children}</PendingCtx.Provider>;
}

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  onSuccess,
  showMessage = true,
  id,
  encType,
}: {
  action: ServerAction;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: (state: ActionState) => void;
  showMessage?: boolean;
  id?: string;
  encType?: "multipart/form-data";
}) {
  const { state, onSubmit, onInput, pending, clientErrors } = useActionForm(action, { inline: true });
  const ref = useRef<HTMLFormElement>(null);
  const handled = useRef<ActionState>(null);
  const modal = useModal();

  useEffect(() => {
    if (state && state !== handled.current) {
      handled.current = state;
      if (state.ok) {
        if (resetOnSuccess) ref.current?.reset();
        onSuccess?.(state);
        if (modal && !state.data?.keepOpen) setTimeout(() => modal.close(), 700);
      }
    }
  }, [state, resetOnSuccess, onSuccess, modal]);

  return (
    <ErrorsCtx.Provider value={{ ...(state?.errors ?? {}), ...clientErrors }}>
      <PendingCtx.Provider value={pending}>
        <form ref={ref} onSubmit={onSubmit} onInput={onInput} className={className} noValidate id={id} encType={encType} aria-busy={pending}>
          {showMessage && Object.keys(clientErrors).length ? (
            <FormMessage message="Certains champs sont à corriger : voir les messages sous les champs." />
          ) : showMessage && state?.message ? (
            <FormMessage ok={state.ok} message={state.message} />
          ) : null}
          {children}
        </form>
      </PendingCtx.Provider>
    </ErrorsCtx.Provider>
  );
}

export function FormMessage({ ok, message }: { ok?: boolean; message: string }) {
  return (
    <div
      role={ok ? "status" : "alert"}
      aria-live="polite"
      className={cn(
        "col-span-full mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm",
        ok
          ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
          : "border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100",
      )}
    >
      {ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
      <span>{message}</span>
    </div>
  );
}

function useFieldError(name: string) {
  const errors = useContext(ErrorsCtx);
  return errors[name]?.[0];
}

type FieldBase = {
  name: string;
  label?: string;
  hint?: string;
  required?: boolean;
  className?: string;
};

function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  id: string;
  label?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="label">
          {label}
          {required ? <span className="ml-0.5 text-red-600" aria-hidden>*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({
  name,
  label,
  hint,
  required,
  className,
  type = "text",
  ...rest
}: FieldBase & Omit<React.ComponentProps<"input">, "name">) {
  const id = useId();
  const error = useFieldError(name);
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={isPassword && show ? "text" : type}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          className={cn("input", isPassword && "pr-11")}
          {...rest}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-text"
            aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        ) : null}
      </div>
    </FieldShell>
  );
}

export function TextareaField({
  name,
  label,
  hint,
  required,
  className,
  rows = 4,
  ...rest
}: FieldBase & Omit<React.ComponentProps<"textarea">, "name">) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <textarea
        id={id}
        name={name}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className="input min-h-[90px] resize-y"
        {...rest}
      />
    </FieldShell>
  );
}

export function SelectField({
  name,
  label,
  hint,
  required,
  className,
  options,
  placeholder,
  ...rest
}: FieldBase &
  Omit<React.ComponentProps<"select">, "name"> & {
    options: { value: string; label: string }[];
    placeholder?: string;
  }) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <select
        id={id}
        name={name}
        required={required}
        aria-invalid={Boolean(error)}
        className="input pr-8"
        {...rest}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function CheckboxField({
  name,
  label,
  hint,
  defaultChecked,
  className,
  required,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
  className?: string;
  required?: boolean;
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <input
          id={id}
          name={name}
          type="checkbox"
          required={required}
          defaultChecked={defaultChecked}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : undefined}
          className="mt-0.5 size-4 rounded border-border-strong accent-brand-700"
        />
        <label htmlFor={id} className="text-sm">
          <span className="font-medium text-text">
            {label}
            {required ? <span className="ml-0.5 text-red-600" aria-hidden>*</span> : null}
          </span>
          {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
        </label>
      </div>
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 pl-7 text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FileField({ name, label, hint, required, className, accept }: FieldBase & { accept?: string }) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <FieldShell id={id} label={label} hint={hint ?? "PDF, image ou DOCX, 3 Mo maximum."} error={error} required={required} className={className}>
      <input
        id={id}
        name={name}
        type="file"
        accept={accept ?? ".pdf,.png,.jpg,.jpeg,.webp,.docx"}
        className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100 dark:file:bg-brand-900 dark:file:text-brand-100"
      />
    </FieldShell>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  pendingLabel = "Enregistrement…",
  name,
  value,
}: {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  className?: string;
  pendingLabel?: string;
  name?: string;
  value?: string;
}) {
  const status = useFormStatus();
  const ctxPending = useContext(PendingCtx);
  const pending = status.pending || ctxPending;
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, size, className)} name={name} value={value} aria-busy={pending}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" /> {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** Bouton d'action unitaire (supprimer, valider…) avec confirmation optionnelle. */
export function InlineAction({
  action,
  fields,
  children,
  confirm,
  variant = "outline",
  size = "sm",
  className,
}: {
  action: ServerAction;
  fields: Record<string, string>;
  children: React.ReactNode;
  confirm?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  className?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={cn("inline", className)}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton variant={variant} size={size} pendingLabel="…">
        {children}
      </SubmitButton>
      {state?.message && !state.ok ? (
        <span role="alert" className="ml-2 text-xs font-medium text-red-600">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
