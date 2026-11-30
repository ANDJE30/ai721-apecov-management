/** Consentement à la mesure d'audience (seul usage non essentiel). Valable 6 mois. */
export const CONSENT_COOKIE = "apecov_consent";
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182;
export type Consent = "accepte" | "refuse";
export function parseConsent(v: string | undefined | null): Consent | null {
  return v === "accepte" || v === "refuse" ? v : null;
}
