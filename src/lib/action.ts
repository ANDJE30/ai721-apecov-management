import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { AuthError } from "./auth/dal";

export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string[] | undefined>;
  data?: Record<string, unknown>;
} | null;

export class UserError extends Error {}

export function formToObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") out[k] = v.trim();
  return out;
}

/** Enveloppe commune aux Server Actions : validation Zod, erreurs métier, erreurs d'accès. */
export async function runAction<S extends z.ZodType>(
  schema: S,
  form: FormData,
  fn: (data: z.infer<S>) => Promise<ActionState | void>,
): Promise<ActionState> {
  const parsed = schema.safeParse(formToObject(form));
  if (!parsed.success) {
    return {
      ok: false,
      message: "Certains champs sont à corriger.",
      errors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }
  try {
    return (await fn(parsed.data)) ?? { ok: true, message: "Enregistré." };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof AuthError || err instanceof UserError) return { ok: false, message: err.message };
    console.error("[action]", err);
    return { ok: false, message: "Une erreur inattendue est survenue. Réessayez ou contactez l'administrateur." };
  }
}

/* Champs réutilisables */
export const zs = {
  text: (max = 190, min = 1) =>
    z.string().min(min, min === 1 ? "Champ obligatoire." : `${min} caractères minimum.`).max(max, `${max} caractères maximum.`),
  optText: (max = 190) =>
    z
      .string()
      .max(max, `${max} caractères maximum.`)
      .optional()
      .transform((v) => (v ? v : null)),
  email: () => z.email("Adresse e-mail invalide.").max(190).transform((v) => v.toLowerCase()),
  optEmail: () =>
    z
      .union([z.literal(""), z.email("Adresse e-mail invalide.").max(190)])
      .optional()
      .transform((v) => (v ? v.toLowerCase() : null)),
  phone: () => z.string().regex(/^\+?[0-9 ]{8,20}$/, "Numéro de téléphone invalide (ex. 6 77 00 00 00)."),
  optPhone: () =>
    z
      .union([z.literal(""), z.string().regex(/^\+?[0-9 ]{8,20}$/, "Numéro de téléphone invalide.")])
      .optional()
      .transform((v) => (v ? v : null)),
  date: () => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  optDate: () =>
    z
      .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.")])
      .optional()
      .transform((v) => (v ? v : null)),
  period: () => z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Période invalide (AAAA-MM)."),
  amount: (min = 1) =>
    z.coerce
      .number({ message: "Montant invalide." })
      .int("Montant entier attendu.")
      .min(min, `Montant minimum : ${min}.`)
      .max(100_000_000, "Montant trop élevé."),
  optAmount: () =>
    z
      .union([z.literal(""), z.coerce.number().int().min(0).max(100_000_000)])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : Number(v))),
  uuid: () => z.uuid("Identifiant invalide."),
  optUuid: () =>
    z
      .union([z.literal(""), z.uuid()])
      .optional()
      .transform((v) => (v ? v : null)),
  bool: () =>
    z
      .string()
      .optional()
      .transform((v) => v === "on" || v === "true" || v === "1"),
};
