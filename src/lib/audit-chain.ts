/**
 * Scellement du journal d'audit : chaque entrée porte un HMAC-SHA256 calculé sur son contenu
 * et sur le sceau de l'entrée précédente. Modifier, insérer ou supprimer une entrée au milieu du
 * journal casse la chaîne ; sans APP_SECRET, impossible de recalculer des sceaux valides.
 */
import { createHmac } from "node:crypto";

export const GENESIS = "GENESE";

export type ChainEntry = {
  userId: string | null;
  userLabel: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  details: unknown;
  ipAddress: string | null;
  createdAt: Date;
};

/** JSON à clés triées : la base (jsonb) ne garde pas l'ordre des clés. */
export function canonicalJson(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function sealEntry(key: Buffer, prev: string, e: ChainEntry): string {
  const payload = canonicalJson({
    action: e.action,
    createdAt: e.createdAt.toISOString(),
    details: e.details ?? null,
    entity: e.entity ?? null,
    entityId: e.entityId ?? null,
    ipAddress: e.ipAddress ?? null,
    userId: e.userId ?? null,
    userLabel: e.userLabel ?? null,
  });
  return createHmac("sha256", key).update(`${prev}|${payload}`).digest("hex");
}

export type ChainRow = ChainEntry & { seq: number; prevHash: string | null; chainHash: string | null };
export type ChainReport = { sealed: number; unsealed: number; brokenAt: ChainRow | null; reason: string | null; lastHash: string | null };

/** Vérifie les entrées scellées dans l'ordre d'insertion. */
export function verifyChain(key: Buffer, rows: ChainRow[]): ChainReport {
  let prev = GENESIS;
  let sealed = 0;
  let unsealed = 0;
  for (const r of rows) {
    if (!r.chainHash) {
      unsealed++;
      continue;
    }
    if (r.prevHash !== prev) return { sealed, unsealed, brokenAt: r, reason: "Entrée précédente supprimée ou modifiée", lastHash: prev };
    if (sealEntry(key, prev, r) !== r.chainHash) return { sealed, unsealed, brokenAt: r, reason: "Contenu de l'entrée modifié", lastHash: prev };
    prev = r.chainHash;
    sealed++;
  }
  return { sealed, unsealed, brokenAt: null, reason: null, lastHash: sealed ? prev : null };
}
