"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { members, passwordResetTokens, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { ROLES } from "@/lib/auth/permissions";
import { audit } from "@/lib/audit";
import { randomToken, readableCode, sha256 } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { destroyAllSessions } from "@/lib/auth/session";
import { appUrl } from "@/lib/app-url";
import { saveSetting, DEFAULT_SETTINGS, getSettings, type AppSettings } from "@/lib/settings";


async function makeResetLink(userId: string, createdById: string) {
  const token = randomToken(32);
  await db.insert(passwordResetTokens).values({ id: sha256(token), userId, expiresAt: new Date(Date.now() + 24 * 3600 * 1000), createdById });
  return `${appUrl()}/reinitialisation/${token}`;
}

const createSchema = z.object({
  memberId: zs.optUuid(),
  email: zs.email(),
  displayName: zs.text(190),
  role: z.enum(ROLES),
});

/** Crée un compte : un mot de passe provisoire est affiché une seule fois et devra être changé. */
export async function createAccountAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(createSchema, form, async (d) => {
    const admin = await assertPermission("users:manage");
    if (d.role === "SUPER_ADMIN" && admin.role !== "SUPER_ADMIN") throw new UserError("Seul un administrateur technique peut créer un autre administrateur.");
    const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email));
    if (exists) return { ok: false, message: "Cette adresse e-mail est déjà utilisée.", errors: { email: ["Adresse déjà utilisée."] } };
    if (d.memberId) {
      const [linked] = await db.select({ id: users.id }).from(users).where(eq(users.memberId, d.memberId));
      if (linked) throw new UserError("Ce membre possède déjà un compte.");
    }
    const temp = `${readableCode(4)}-${readableCode(4)}-${readableCode(4)}`;
    const [u] = await db
      .insert(users)
      .values({ email: d.email, displayName: d.displayName, role: d.role, memberId: d.memberId, passwordHash: await hashPassword(temp), mustChangePassword: true })
      .returning({ id: users.id });
    if (d.memberId) await db.update(members).set({ email: d.email }).where(and(eq(members.id, d.memberId)));
    await audit(admin, "user.create", "user", u.id, { role: d.role, email: d.email });
    revalidatePath("/espace/administration/utilisateurs");
    if (d.memberId) revalidatePath(`/espace/membres/${d.memberId}`);
    return {
      ok: true,
      message: "Compte créé. Communiquez ces identifiants en main propre ou par WhatsApp : ils ne seront plus affichés.",
      data: { keepOpen: true, email: d.email, temp, url: `${appUrl()}/connexion` },
    };
  });
}

export async function resetLinkAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ userId: zs.uuid() }), form, async ({ userId }) => {
    const admin = await assertPermission("users:manage");
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    if (!u) throw new UserError("Compte introuvable.");
    if (u.role === "SUPER_ADMIN" && admin.role !== "SUPER_ADMIN") throw new UserError("Action réservée à un administrateur technique.");
    const link = await makeResetLink(userId, admin.id);
    await db.update(users).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(users.id, userId));
    await audit(admin, "user.reset_link", "user", userId);
    return { ok: true, message: "Lien valable 24 heures, utilisable une seule fois.", data: { keepOpen: true, link } };
  });
}

const updateSchema = z.object({ userId: zs.uuid(), role: z.enum(ROLES), isActive: zs.bool() });

export async function updateAccountAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(updateSchema, form, async ({ userId, role, isActive }) => {
    const admin = await assertPermission("users:manage");
    if (userId === admin.id && (role !== admin.role || !isActive)) throw new UserError("Vous ne pouvez pas modifier votre propre rôle ni désactiver votre compte.");
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    if (!u) throw new UserError("Compte introuvable.");
    if ((u.role === "SUPER_ADMIN" || role === "SUPER_ADMIN") && admin.role !== "SUPER_ADMIN") throw new UserError("Action réservée à un administrateur technique.");
    if (u.role === "SUPER_ADMIN" && (role !== "SUPER_ADMIN" || !isActive)) {
      const [{ n }] = await db.select({ n: count() }).from(users).where(and(eq(users.role, "SUPER_ADMIN"), eq(users.isActive, true), ne(users.id, userId)));
      if (n === 0) throw new UserError("Il doit rester au moins un administrateur technique actif.");
    }
    await db.update(users).set({ role, isActive }).where(eq(users.id, userId));
    if (!isActive || role !== u.role) await destroyAllSessions(userId);
    await audit(admin, "user.update", "user", userId, { from: { role: u.role, isActive: u.isActive }, to: { role, isActive } });
    revalidatePath("/espace/administration/utilisateurs");
    return { ok: true, message: "Compte mis à jour. Les sessions ouvertes ont été fermées si le rôle a changé." };
  });
}

export async function revokeSessionsAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ userId: zs.uuid() }), form, async ({ userId }) => {
    const admin = await assertPermission("users:manage");
    await destroyAllSessions(userId);
    await audit(admin, "user.sessions_revoked", "user", userId);
    return { ok: true, message: "Toutes les sessions de ce compte ont été fermées." };
  });
}

export async function disableTwoFactorAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ userId: zs.uuid() }), form, async ({ userId }) => {
    const admin = await assertPermission("users:manage");
    await db.update(users).set({ totpEnabled: false, totpSecretEnc: null, recoveryCodes: null }).where(eq(users.id, userId));
    await destroyAllSessions(userId);
    await audit(admin, "user.2fa_reset", "user", userId);
    return { ok: true, message: "Double authentification désactivée pour ce compte (téléphone perdu, par exemple)." };
  });
}

/* --------------------------- Paramètres --------------------------- */

const num = (min = 0, max = 100_000_000) => z.coerce.number().int().min(min).max(max);

const settingsSchema = z.object({
  section: z.enum(["association", "dues", "assistance", "fines", "separation", "governance", "security"]),
  payload: z.string().max(20000),
});

const sectionSchemas = {
  association: z.object({
    name: zs.text(190),
    acronym: zs.text(20),
    motto: zs.text(80),
    slogan: zs.text(190),
    address: zs.text(190),
    city: zs.text(120),
    phone: z.string().max(40),
    email: z.email().max(190),
    statutesAdoptedOn: zs.date(),
  }),
  dues: z.object({ monthlyAmount: num(0, 1_000_000), startPeriod: zs.period(), graceMonths: num(0, 12), fiscalYearStartMonth: num(1, 12) }),
  fines: z.object({ absenceMemberDeath: num(0, 1_000_000), absenceOther: num(0, 1_000_000) }),
  governance: z.object({ bexMandateYears: num(1, 10), quorumPercent: num(1, 100), partialElectionDelayDays: num(1, 90) }),
  security: z.object({ mandatory2fa: z.enum(["ADMIN", "SIGNATAIRES", "BUREAU"]) }),
  separation: z.object({
    minYears: num(0, 60),
    tranches: z.array(z.object({ min: num(0, 80), max: z.union([num(0, 80), z.null()]), amount: num(0, 1_000_000) })).max(10),
  }),
  assistance: z.object({
    slaBusinessHours: num(1, 240),
    baremeConfirmed: z.boolean(),
    specialContributionMinYears: num(0, 60),
    delegationMaxOutsideYaounde: num(1, 20),
    bareme: z.record(z.string(), z.array(z.object({ min: num(0, 80), max: z.union([num(0, 80), z.null()]), amount: num(0, 10_000_000) })).max(10)),
  }),
} as const;

export async function saveSettingsAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(settingsSchema, form, async ({ section, payload }) => {
    const admin = await assertPermission("settings:write");
    let raw: unknown;
    try {
      raw = JSON.parse(payload);
    } catch {
      throw new UserError("Données illisibles.");
    }
    const parsed = sectionSchemas[section].safeParse(raw);
    if (!parsed.success) throw new UserError(`Valeurs invalides : ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
    const current = await getSettings();
    const value = { ...(current[section] ?? DEFAULT_SETTINGS[section]), ...parsed.data } as AppSettings[typeof section];
    await saveSetting(section, value);
    await audit(admin, "settings.update", "settings", section);
    revalidatePath("/", "layout");
    return { ok: true, message: "Paramètres enregistrés." };
  });
}
