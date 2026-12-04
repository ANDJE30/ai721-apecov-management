import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { normalizeDatabaseUrl } from "@/db/url";

import { DEFAULT_SETTINGS, type AppSettings } from "./settings-defaults";
export { DEFAULT_SETTINGS };
export type { AppSettings, Tranche } from "./settings-defaults";

type Key = keyof AppSettings;

function merge<T extends object>(base: T, value: unknown): T {
  if (!value || typeof value !== "object") return base;
  return { ...base, ...(value as Partial<T>) };
}

export const getSettings = cache(async (): Promise<AppSettings> => {
  // Sans base (compilation, mise en service) : valeurs par défaut, sans tenter de connexion.
  if (!normalizeDatabaseUrl(process.env.DATABASE_URL)) return { ...DEFAULT_SETTINGS };
  const rows = await db.select().from(settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULT_SETTINGS };
  (Object.keys(DEFAULT_SETTINGS) as Key[]).forEach((k) => {
    // @ts-expect-error fusion clé par clé
    out[k] = merge(DEFAULT_SETTINGS[k], map.get(k));
  });
  return out;
});

export async function saveSetting<K extends Key>(key: K, value: AppSettings[K]) {
  const existing = await db.select().from(settings).where(eq(settings.key, key));
  if (existing.length) await db.update(settings).set({ value }).where(eq(settings.key, key));
  else await db.insert(settings).values({ key, value });
}
