import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, members } from "@/db/schema";
import { readSessionToken, validateSessionToken } from "./session";
import { can, type Permission, type Role } from "./permissions";
import { getSettings } from "@/lib/settings";
import { twoFactorRequired } from "@/lib/security-policy";

export type CurrentUser = {
  id: string;
  sessionId: string;
  email: string;
  displayName: string;
  role: Role;
  memberId: string | null;
  memberName: string | null;
  mustChangePassword: boolean;
  totpEnabled: boolean;
};

/** Lecture unique par requête de l'utilisateur connecté (Data Access Layer). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await readSessionToken();
  if (!token) return null;
  const session = await validateSessionToken(token);
  if (!session || session.twoFactorPending) return null;
  const [u] = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      role: users.role,
      memberId: users.memberId,
      mustChangePassword: users.mustChangePassword,
      totpEnabled: users.totpEnabled,
      firstName: members.firstName,
      lastName: members.lastName,
    })
    .from(users)
    .leftJoin(members, eq(members.id, users.memberId))
    .where(eq(users.id, session.userId))
    .limit(1);
  if (!u) return null;
  return {
    id: u.id,
    sessionId: session.id,
    email: u.email,
    displayName: u.displayName,
    role: u.role,
    memberId: u.memberId,
    memberName: u.firstName ? `${u.firstName} ${u.lastName}` : null,
    mustChangePassword: u.mustChangePassword,
    totpEnabled: u.totpEnabled,
  };
});

/** Session en attente de second facteur (page de vérification TOTP). */
export const getPendingTwoFactor = cache(async () => {
  const token = await readSessionToken();
  if (!token) return null;
  const session = await validateSessionToken(token);
  if (!session || !session.twoFactorPending) return null;
  return session;
});

/** La fonction de l'utilisateur impose-t-elle une double authentification qu'il n'a pas encore activée ? */
export async function mustEnrollTwoFactor(user: Pick<CurrentUser, "role" | "totpEnabled">): Promise<boolean> {
  if (user.totpEnabled) return false;
  const s = await getSettings();
  return twoFactorRequired(user.role, s.security.mandatory2fa);
}

export async function isTwoFactorMandatory(role: Role): Promise<boolean> {
  const s = await getSettings();
  return twoFactorRequired(role, s.security.mandatory2fa);
}

export async function requireUser(opts: { allowPasswordChange?: boolean; allowTwoFactorSetup?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (user.mustChangePassword && !opts.allowPasswordChange) redirect("/espace/securite/mot-de-passe?premiere=1");
  if (!opts.allowTwoFactorSetup && (await mustEnrollTwoFactor(user))) redirect("/espace/securite?double=obligatoire");
  return user;
}

export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await requireUser();
  if (!can(user.role, permission)) redirect("/espace?refus=1");
  return user;
}

/** Pour les Server Actions : lève une erreur au lieu de rediriger. */
export class AuthError extends Error {}

export async function assertPermission(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Session expirée. Reconnectez-vous.");
  if (user.mustChangePassword) throw new AuthError("Changez d'abord votre mot de passe.");
  if (await mustEnrollTwoFactor(user)) throw new AuthError("Activez d'abord la double authentification (menu Sécurité du compte).");
  if (!can(user.role, permission)) throw new AuthError("Action non autorisée pour votre rôle.");
  return user;
}

export async function assertUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Session expirée. Reconnectez-vous.");
  return user;
}

export function hasPermission(user: CurrentUser, permission: Permission) {
  return can(user.role, permission);
}
