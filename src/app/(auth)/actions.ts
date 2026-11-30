"use server";

import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import * as OTPAuth from "otpauth";
import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { decrypt, sha256 } from "@/lib/crypto";
import { burnPasswordCheck, hashPassword, passwordPolicyErrors, verifyPassword } from "@/lib/password";
import { clearRateLimit, rateLimit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { createSession, destroyAllSessions, destroyCurrentSession, promoteSession } from "@/lib/auth/session";
import { getPendingTwoFactor, getCurrentUser } from "@/lib/auth/dal";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const GENERIC = "Adresse e-mail ou mot de passe incorrect.";

function safeNext(next: string | undefined | null): string {
  if (next && next.startsWith("/espace") && !next.startsWith("//") && !next.includes("\\")) return next;
  return "/espace";
}

const loginSchema = z.object({
  email: zs.email(),
  password: z.string().min(1, "Mot de passe requis.").max(128),
  suite: z.string().max(300).optional(),
});

export async function loginAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  let destination = "/espace";
  const result = await runAction(loginSchema, form, async ({ email, password, suite }) => {
    const { ip } = await requestMeta();
    if (!(await rateLimit(`login-ip:${ip}`, 30, 15 * 60)) || !(await rateLimit(`login-email:${email}`, 10, 15 * 60))) {
      throw new UserError("Trop de tentatives. Patientez quelques minutes avant de réessayer.");
    }
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      await burnPasswordCheck(password);
      await audit(null, "auth.login_failed", "user", null, { email, reason: "unknown_email" });
      throw new UserError(GENERIC);
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new UserError(`Compte verrouillé après plusieurs échecs. Réessayez dans ${minutes} min ou contactez l'administrateur.`);
    }
    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      const fails = user.failedLoginCount + 1;
      await db
        .update(users)
        .set({
          failedLoginCount: fails >= MAX_FAILS ? 0 : fails,
          lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000) : null,
        })
        .where(eq(users.id, user.id));
      await audit({ id: user.id, displayName: user.displayName }, "auth.login_failed", "user", user.id, { attempts: fails });
      if (fails >= MAX_FAILS) throw new UserError(`Compte verrouillé ${LOCK_MINUTES} minutes après ${MAX_FAILS} échecs.`);
      throw new UserError(GENERIC);
    }
    if (!user.isActive) throw new UserError("Ce compte est désactivé. Contactez le Secrétariat général.");
    await db.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, user.id));
    await clearRateLimit(`login-email:${email}`);
    if (user.totpEnabled && user.totpSecretEnc) {
      await createSession(user.id, { twoFactorPending: true });
      destination = `/connexion/verification?suite=${encodeURIComponent(safeNext(suite))}`;
      return { ok: true };
    }
    await createSession(user.id);
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    await audit({ id: user.id, displayName: user.displayName }, "auth.login", "user", user.id);
    destination = user.mustChangePassword ? "/espace/securite/mot-de-passe?premiere=1" : safeNext(suite);
    return { ok: true };
  });
  if (result?.ok) redirect(destination);
  return result;
}

const totpSchema = z.object({
  code: z.string().min(6, "Code à 6 chiffres ou code de secours.").max(20),
  suite: z.string().max(300).optional(),
});

export async function verifyTwoFactorAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  let destination = "/espace";
  const result = await runAction(totpSchema, form, async ({ code, suite }) => {
    const pending = await getPendingTwoFactor();
    if (!pending) {
      destination = "/connexion";
      return { ok: true };
    }
    if (!(await rateLimit(`2fa:${pending.id}`, 6, 10 * 60))) {
      await destroyCurrentSession();
      throw new UserError("Trop d'essais. Reconnectez-vous.");
    }
    const [user] = await db.select().from(users).where(eq(users.id, pending.userId));
    if (!user?.totpSecretEnc) throw new UserError("Double authentification non configurée.");
    const clean = code.replace(/\s/g, "");
    let valid = false;
    if (/^\d{6}$/.test(clean)) {
      const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(decrypt(user.totpSecretEnc)), digits: 6, period: 30 });
      valid = totp.validate({ token: clean, window: 1 }) !== null;
    } else {
      const hashed = sha256(clean.toUpperCase());
      const codes = user.recoveryCodes ?? [];
      if (codes.includes(hashed)) {
        valid = true;
        await db.update(users).set({ recoveryCodes: codes.filter((c) => c !== hashed) }).where(eq(users.id, user.id));
        await audit({ id: user.id, displayName: user.displayName }, "auth.recovery_code_used", "user", user.id);
      }
    }
    if (!valid) {
      await audit({ id: user.id, displayName: user.displayName }, "auth.2fa_failed", "user", user.id);
      throw new UserError("Code incorrect ou expiré.");
    }
    await promoteSession(pending.id);
    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
    await audit({ id: user.id, displayName: user.displayName }, "auth.login", "user", user.id, { twoFactor: true });
    destination = user.mustChangePassword ? "/espace/securite/mot-de-passe?premiere=1" : safeNext(suite);
    return { ok: true };
  });
  if (result?.ok) redirect(destination);
  return result;
}

export async function logoutAction() {
  const user = await getCurrentUser();
  if (user) await audit(user, "auth.logout", "user", user.id);
  await destroyCurrentSession();
  redirect("/connexion?deconnecte=1");
}

const resetSchema = z
  .object({
    token: z.string().min(20).max(100),
    password: z.string().min(1, "Mot de passe requis."),
    confirm: z.string().min(1, "Confirmation requise."),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Les deux mots de passe ne correspondent pas." });

export async function resetPasswordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const result = await runAction(resetSchema, form, async ({ token, password }) => {
    const { ip } = await requestMeta();
    if (!(await rateLimit(`reset:${ip}`, 10, 15 * 60))) throw new UserError("Trop de tentatives, patientez.");
    const [row] = await db
      .select({ id: passwordResetTokens.id, userId: passwordResetTokens.userId, email: users.email, displayName: users.displayName })
      .from(passwordResetTokens)
      .innerJoin(users, eq(users.id, passwordResetTokens.userId))
      .where(
        and(eq(passwordResetTokens.id, sha256(token)), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, new Date())),
      );
    if (!row) throw new UserError("Lien invalide, expiré ou déjà utilisé. Demandez-en un nouveau au Secrétariat général.");
    const errors = passwordPolicyErrors(password, [row.email.split("@")[0], ...row.displayName.split(" ")]);
    if (errors.length) return { ok: false, message: "Mot de passe trop faible.", errors: { password: errors } };
    await db
      .update(users)
      .set({
        passwordHash: await hashPassword(password),
        passwordChangedAt: new Date(),
        mustChangePassword: false,
        failedLoginCount: 0,
        lockedUntil: null,
      })
      .where(eq(users.id, row.userId));
    await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, row.id));
    await destroyAllSessions(row.userId);
    await audit({ id: row.userId, displayName: row.displayName }, "auth.password_reset", "user", row.userId);
    return { ok: true };
  });
  if (result?.ok) redirect("/connexion?reinitialise=1");
  return result;
}
