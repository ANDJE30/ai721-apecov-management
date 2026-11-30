import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { notifications, users } from "@/db/schema";
import type { Role } from "./auth/permissions";

export async function notifyUsers(userIds: string[], title: string, body?: string, link?: string) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  await db.insert(notifications).values(ids.map((userId) => ({ userId, title, body, link })));
}

export async function notifyRoles(roles: Role[], title: string, body?: string, link?: string) {
  const rows = await db.select({ id: users.id }).from(users).where(inArray(users.role, roles));
  await notifyUsers(
    rows.map((r) => r.id),
    title,
    body,
    link,
  );
}
