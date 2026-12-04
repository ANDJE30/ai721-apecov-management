import "server-only";
import { and, eq, sql } from "drizzle-orm";
import * as OTPAuth from "otpauth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { decrypt, sha256 } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";

export type SecondFactorResult = "ok" | "recovery" | "invalid" | "replay";

/**
 * Vérifie un code TOTP (fenêtre de ±30 s) ou un code de secours.
 * Un code TOTP déjà accepté est refusé s'il est présenté une seconde fois (anti-rejeu).
 */
export async function checkSecondFactor(user: { id: string; totpSecretEnc: string | null; recoveryCodes: string[] | null }, code: string): Promise<SecondFactorResult> {
  if (!user.totpSecretEnc) return "invalid";
  const clean = code.replace(/\s/g, "");
  if (/^\d{6}$/.test(clean)) {
    const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(decrypt(user.totpSecretEnc)), digits: 6, period: 30 });
    const delta = totp.validate({ token: clean, window: 1 });
    if (delta === null) return "invalid";
    const step = Math.floor(Date.now() / 30_000) + delta;
    if (!(await rateLimit(`totp-used:${user.id}:${step}`, 1, 120))) return "replay";
    return "ok";
  }
  if (!/^[A-Za-z0-9-]{8,20}$/.test(clean)) return "invalid";
  const hashed = sha256(clean.toUpperCase());
  // Retrait atomique : deux requêtes simultanées ne peuvent pas consommer le même code.
  const used = await db
    .update(users)
    .set({ recoveryCodes: sql`${users.recoveryCodes} - ${hashed}::text` })
    .where(and(eq(users.id, user.id), sql`${users.recoveryCodes} @> ${JSON.stringify([hashed])}::jsonb`))
    .returning({ id: users.id });
  return used.length ? "recovery" : "invalid";
}
