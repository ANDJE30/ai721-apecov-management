import "server-only";
import { hash, verify } from "@node-rs/argon2";

// Paramètres Argon2id recommandés par l'OWASP (m=19 Mio, t=2, p=1).
const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(hashed: string, password: string): Promise<boolean> {
  try {
    return await verify(hashed, password);
  } catch {
    return false;
  }
}

/** Hachage factice pour égaliser le temps de réponse quand le compte n'existe pas. */
let dummyHash: string | null = null;
export async function burnPasswordCheck(password: string): Promise<void> {
  if (!dummyHash) dummyHash = await hashPassword("apecov-dummy-password-for-timing");
  await verifyPassword(dummyHash, password);
}

const COMMON = new Set([
  "password", "motdepasse", "azerty123", "12345678", "123456789", "1234567890", "qwerty123",
  "apecov2026", "apecov123", "collegevogt", "vogt2026", "admin123", "cameroun237", "password123",
]);

/** Politique : 10 caractères minimum, 3 classes sur 4, hors liste des mots de passe courants. */
export function passwordPolicyErrors(password: string, context: string[] = []): string[] {
  const errors: string[] = [];
  if (password.length < 10) errors.push("Au moins 10 caractères.");
  if (password.length > 128) errors.push("128 caractères au maximum.");
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  if (classes < 3) errors.push("Mélanger au moins trois types : minuscules, majuscules, chiffres, symboles.");
  const lower = password.toLowerCase();
  if (COMMON.has(lower.replace(/[^a-z0-9]/g, ""))) errors.push("Ce mot de passe est trop courant.");
  for (const c of context) {
    if (c && c.length >= 4 && lower.includes(c.toLowerCase())) {
      errors.push("Ne pas réutiliser votre nom ou votre adresse e-mail.");
      break;
    }
  }
  return errors;
}
