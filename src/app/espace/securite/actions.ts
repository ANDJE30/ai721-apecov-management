"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { runAction, UserError, type ActionState } from "@/lib/action";
import { assertUser, isTwoFactorMandatory } from "@/lib/auth/dal";
import { checkSecondFactor } from "@/lib/auth/totp";
import { audit } from "@/lib/audit";
import { encrypt, readableCode, sha256 } from "@/lib/crypto";
import { hashPassword, passwordPolicyErrors, verifyPassword } from "@/lib/password";
import { createSession, destroyAllSessions, destroyOtherSessions } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";

const pwdSchema = z
  .object({ current: z.string().min(1, "Mot de passe actuel requis.").max(128), password: z.string().min(1).max(128), confirm: z.string().min(1) })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Les deux mots de passe ne correspondent pas." })
  .refine((d) => d.password !== d.current, { path: ["password"], message: "Choisissez un mot de passe différent de l'actuel." });

/**
 * Pas de redirect() serveur ici : le rendu de la page suivante dans la même requête réutiliserait
 * l'utilisateur mis en cache avant le changement. Le navigateur recharge la page (nouvelle requête).
 */
export async function changePasswordAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(pwdSchema, form, async (d) => {
    const user = await assertUser();
    if (!(await rateLimit(`pwd:${user.id}`, 8, 15 * 60))) throw new UserError("Trop de tentatives, patientez.");
    const [u] = await db.select().from(users).where(eq(users.id, user.id));
    if (!(await verifyPassword(u.passwordHash, d.current))) return { ok: false, message: "Mot de passe actuel incorrect.", errors: { current: ["Incorrect."] } };
    const errors = passwordPolicyErrors(d.password, [u.email.split("@")[0], ...u.displayName.split(" ")]);
    if (errors.length) return { ok: false, message: "Mot de passe trop faible.", errors: { password: errors } };
    await db.update(users).set({ passwordHash: await hashPassword(d.password), passwordChangedAt: new Date(), mustChangePassword: false }).where(eq(users.id, u.id));
    await destroyAllSessions(u.id);
    await createSession(u.id);
    await audit(user, "auth.password_changed", "user", u.id);
    return { ok: true, message: "Mot de passe modifié.", data: { next: "/espace/securite?mdp=1" } };
  });
}

/** Étape 1 : génère un secret TOTP (non activé tant que le code n'est pas confirmé). */
export async function startTwoFactorAction(): Promise<ActionState> {
  const user = await assertUser();
  // Un secret actif ne se remplace pas depuis une session : il faut d'abord désactiver (mot de passe + code).
  if (user.totpEnabled) return { ok: false, message: "La double authentification est déjà active." };
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({ issuer: "APECOV", label: user.email, secret, digits: 6, period: 30 });
  await db.update(users).set({ totpSecretEnc: encrypt(secret.base32), totpEnabled: false }).where(eq(users.id, user.id));
  const qr = await QRCode.toDataURL(totp.toString(), { margin: 1, width: 220 });
  return { ok: true, data: { qr, secret: secret.base32 } };
}

export async function confirmTwoFactorAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ code: z.string().regex(/^\d{6}$/, "Code à 6 chiffres.") }), form, async ({ code }) => {
    const user = await assertUser();
    if (!(await rateLimit(`2fa-setup:${user.id}`, 10, 15 * 60))) throw new UserError("Trop de tentatives, patientez.");
    const [u] = await db.select().from(users).where(eq(users.id, user.id));
    if (u.totpEnabled) throw new UserError("La double authentification est déjà active.");
    if (!u.totpSecretEnc) throw new UserError("Recommencez la configuration.");
    if ((await checkSecondFactor({ ...u, recoveryCodes: null }, code)) !== "ok") return { ok: false, message: "Code incorrect. Vérifiez l'heure de votre téléphone.", errors: { code: ["Incorrect."] } };
    const codes = Array.from({ length: 8 }, () => `${readableCode(4)}-${readableCode(4)}`);
    await db.update(users).set({ totpEnabled: true, recoveryCodes: codes.map((c) => sha256(c)) }).where(eq(users.id, u.id));
    // Les sessions ouvertes avec le seul mot de passe sont fermées : seule celle-ci reste active.
    await destroyOtherSessions(u.id, user.sessionId);
    await audit(user, "auth.2fa_enabled", "user", u.id);
    revalidatePath("/espace/securite");
    return { ok: true, message: "Double authentification activée.", data: { codes } };
  });
}

export async function disableOwnTwoFactorAction(_p: ActionState, form: FormData): Promise<ActionState> {
  const schema = z.object({ current: z.string().min(1, "Mot de passe requis.").max(128), code: z.string().min(6, "Code à 6 chiffres ou code de secours.").max(20) });
  return runAction(schema, form, async ({ current, code }) => {
    const user = await assertUser();
    if (await isTwoFactorMandatory(user.role)) throw new UserError("Votre fonction impose la double authentification : elle ne peut pas être désactivée. En cas de perte du téléphone, demandez une réinitialisation à l'administrateur.");
    if (!(await rateLimit(`2fa-disable:${user.id}`, 5, 15 * 60))) throw new UserError("Trop de tentatives, patientez.");
    const [u] = await db.select().from(users).where(eq(users.id, user.id));
    if (!(await verifyPassword(u.passwordHash, current))) return { ok: false, message: "Mot de passe incorrect.", errors: { current: ["Incorrect."] } };
    const second = await checkSecondFactor(u, code);
    if (second === "invalid" || second === "replay") return { ok: false, message: "Code incorrect ou déjà utilisé.", errors: { code: ["Incorrect."] } };
    await db.update(users).set({ totpEnabled: false, totpSecretEnc: null, recoveryCodes: null }).where(eq(users.id, u.id));
    await audit(user, "auth.2fa_disabled", "user", u.id);
    revalidatePath("/espace/securite");
    return { ok: true, message: "Double authentification désactivée." };
  });
}

export async function revokeSessionAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: z.string().regex(/^[0-9a-f]{64}$/) }), form, async ({ id }) => {
    const user = await assertUser();
    if (id === user.sessionId) throw new UserError("Utilisez « Se déconnecter » pour la session en cours.");
    await db.delete(sessions).where(and(eq(sessions.id, id), eq(sessions.userId, user.id)));
    await audit(user, "auth.session_revoked", "user", user.id);
    revalidatePath("/espace/securite");
    return { ok: true };
  });
}
