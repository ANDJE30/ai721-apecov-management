import "server-only";
import { cookies } from "next/headers";
import { and, eq, lt, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { randomToken, sha256 } from "@/lib/crypto";
import { requestMeta } from "@/lib/request";

const isProd = process.env.NODE_ENV === "production";
export const SESSION_COOKIE = isProd ? "__Host-apecov_session" : "apecov_session";
const ABSOLUTE_MS = 24 * 60 * 60 * 1000; // 24 h maximum
const IDLE_MS = 3 * 60 * 60 * 1000; // déconnexion après 3 h d'inactivité
const PENDING_2FA_MS = 10 * 60 * 1000; // 10 min pour saisir le code TOTP

export async function createSession(userId: string, opts: { twoFactorPending?: boolean } = {}) {
  const token = randomToken(32);
  const { ip, userAgent } = await requestMeta();
  const pending = Boolean(opts.twoFactorPending);
  const expiresAt = new Date(Date.now() + (pending ? PENDING_2FA_MS : ABSOLUTE_MS));
  await db.insert(sessions).values({
    id: sha256(token),
    userId,
    expiresAt,
    twoFactorPending: pending,
    ipAddress: ip,
    userAgent,
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    priority: "high",
  });
  // Nettoyage opportuniste des sessions expirées.
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
}

export async function readSessionToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export type SessionRecord = {
  id: string;
  userId: string;
  twoFactorPending: boolean;
};

/** Valide le jeton : expiration absolue, inactivité, compte actif. */
export async function validateSessionToken(token: string): Promise<SessionRecord | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const id = sha256(token);
  const [row] = await db
    .select({
      id: sessions.id,
      userId: sessions.userId,
      expiresAt: sessions.expiresAt,
      lastSeenAt: sessions.lastSeenAt,
      twoFactorPending: sessions.twoFactorPending,
      createdAt: sessions.createdAt,
      isActive: users.isActive,
      passwordChangedAt: users.passwordChangedAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id))
    .limit(1);
  if (!row) return null;
  const now = Date.now();
  const expired =
    row.expiresAt.getTime() < now ||
    now - row.lastSeenAt.getTime() > IDLE_MS ||
    !row.isActive ||
    row.passwordChangedAt.getTime() > row.createdAt.getTime() + 1000;
  if (expired) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }
  if (now - row.lastSeenAt.getTime() > 60_000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, id));
  }
  return { id: row.id, userId: row.userId, twoFactorPending: row.twoFactorPending };
}

export async function promoteSession(sessionId: string) {
  await db
    .update(sessions)
    .set({ twoFactorPending: false, expiresAt: new Date(Date.now() + ABSOLUTE_MS), lastSeenAt: new Date() })
    .where(eq(sessions.id, sessionId));
  const token = await readSessionToken();
  if (token) {
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/",
      maxAge: ABSOLUTE_MS / 1000,
      priority: "high",
    });
  }
}

export async function destroyCurrentSession() {
  const token = await readSessionToken();
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function destroyOtherSessions(userId: string, keepSessionId: string) {
  await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId)));
}

export async function destroyAllSessions(userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function purgeExpired() {
  await db
    .delete(sessions)
    .where(or(lt(sessions.expiresAt, new Date()), lt(sessions.lastSeenAt, sql`now() - interval '3 hours'`)));
}
