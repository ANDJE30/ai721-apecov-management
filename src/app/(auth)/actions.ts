"use server";

import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { passwordResetTokens, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { sha256 } from "@/lib/crypto";
import { burnPasswordCheck, hashPassword, passwordPolicyErrors, verifyPassword } from "@/lib/password";
import { clearRateLimit, peekRateLimit, rateLimit } from "@/lib/rate-limit";
import { checkSecondFactor } from "@/lib/auth/totp";
import { requestMeta } from "@/lib/request";
import { createSession, destroyAllSessions, destroyCurrentSession, promoteSession } from "@/lib/auth/session";
import { getPendingTwoFactor, getCurrentUser } from "@/lib/auth/dal";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const GENERIC = "Adresse e-mail ou mot de passe incorrect.";
/** Même message que l'adresse existe ou non : le verrouillage ne révèle pas l'existence d'un compte. */
const LOCKED = `Trop d'échecs pour cette adresse : connexion bloquée ${LOCK_MINUTES} minutes. Contactez l'administrateur si besoin.`;
const MAX_2FA_FAILS = 10;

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
    const failKey = `login-fail:${email}`;
    if ((await peekRateLimit(failKey)) >= MAX_FAILS) {
      await burnPasswordCheck(password);
      throw new UserError(LOCKED);
    }
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      await burnPasswordCheck(password);
      const allowed = await rateLimit(failKey, MAX_FAILS - 1, LOCK_MINUTES * 60);
      await audit(null, "auth.login_failed", "user", null, { email, reason: "unknown_email" });
      throw new UserError(allowed ? GENERIC : LOCKED);
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      await burnPasswordCheck(password);
      throw new UserError(LOCKED);
    }
    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      const allowed = await rateLimit(failKey, MAX_FAILS - 1, LOCK_MINUTES * 60);
      const fails = user.failedLoginCount + 1;
      await db
        .update(users)
        .set({ failedLoginCount: allowed ? fails : 0, lockedUntil: allowed ? null : new Date(Date.now() + LOCK_MINUTES * 60000) })
        .where(eq(users.id, user.id));
      await audit({ id: user.id, displayName: user.displayName }, allowed ? "auth.login_failed" : "auth.account_locked", "user", user.id, { attempts: fails });
      throw new UserError(allowed ? GENERIC : LOCKED);
    }
    if (!user.isActive) throw new UserError("Ce compte est désactivé. Contactez le Secrétariat général.");
    await db.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, user.id));
    await clearRateLimit(`login-email:${email}`);
    await clearRateLimit(failKey);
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
    const [user] = await db.select().from(users).where(eq(users.id, pending.userId));
    if (!user?.totpSecretEnc) throw new UserError("Double authentification non configurée.");
    // Limite par session et par compte : ouvrir de nouvelles sessions ne donne pas d'essais supplémentaires.
    const sessionOk = await rateLimit(`2fa:${pending.id}`, 6, 10 * 60);
    const userOk = await rateLimit(`2fa-user:${user.id}`, MAX_2FA_FAILS, LOCK_MINUTES * 60);
    if (!sessionOk || !userOk) {
      if (!userOk) {
        await db.update(users).set({ lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60000) }).where(eq(users.id, user.id));
        await audit({ id: user.id, displayName: user.displayName }, "auth.account_locked", "user", user.id, { reason: "2fa" });
      }
      await destroyCurrentSession();
      throw new UserError("Trop d'essais. Reconnectez-vous plus tard.");
    }
    const result = await checkSecondFactor(user, code);
    if (result === "replay") throw new UserError("Ce code a déjà servi. Attendez le code suivant de votre application.");
    if (result === "invalid") {
      await audit({ id: user.id, displayName: user.displayName }, "auth.2fa_failed", "user", user.id);
      throw new UserError("Code incorrect ou expiré.");
    }
    if (result === "recovery") await audit({ id: user.id, displayName: user.displayName }, "auth.recovery_code_used", "user", user.id);
    await clearRateLimit(`2fa-user:${user.id}`);
    await promoteSession(pending.id, user.id);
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
