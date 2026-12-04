/** Règles de sécurité sans dépendance serveur (testées par les tests unitaires). */
import type { Role } from "./auth/permissions";

export const TWO_FACTOR_POLICIES = ["ADMIN", "SIGNATAIRES", "BUREAU"] as const;
export type TwoFactorPolicy = (typeof TWO_FACTOR_POLICIES)[number];

export const TWO_FACTOR_POLICY_LABELS: Record<TwoFactorPolicy, string> = {
  ADMIN: "Administrateur technique seulement",
  SIGNATAIRES: "Administrateur, Président, Vice-président et Trésorier (recommandé)",
  BUREAU: "Toutes les fonctions du Bureau et des organes de contrôle",
};

const SIGNATAIRES: Role[] = ["SUPER_ADMIN", "PRESIDENT", "VICE_PRESIDENT", "TRESORIER"];

/** La double authentification est-elle imposée à ce rôle ? */
export function twoFactorRequired(role: Role, policy: TwoFactorPolicy | undefined): boolean {
  switch (policy ?? "SIGNATAIRES") {
    case "ADMIN":
      return role === "SUPER_ADMIN";
    case "BUREAU":
      return role !== "MEMBRE";
    default:
      return SIGNATAIRES.includes(role);
  }
}

/** En-tête Content-Disposition sûr : nom ASCII de repli et nom UTF-8 encodé (RFC 6266 et 5987). */
export function contentDisposition(type: "inline" | "attachment", fileName: string): string {
  const ascii = fileName.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\\r\n;]/g, "_").slice(0, 120) || "document";
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName.slice(0, 120))}`;
}

/**
 * Contenu actif refusé dans les pièces jointes : JavaScript ou lancement d'application dans un PDF,
 * macros dans un document Word. Retourne la raison du refus, ou null.
 */
export function activeContentReason(mime: string, data: Uint8Array): string | null {
  const text = Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString("latin1");
  if (mime === "application/pdf" && /\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b/.test(text)) {
    return "PDF refusé : il contient du code actif ou un fichier incorporé. Imprimez-le en PDF puis renvoyez-le.";
  }
  if (mime.includes("wordprocessingml") && /vbaProject|vbaData|activeX/i.test(text)) {
    return "Document Word refusé : il contient des macros ou des contrôles ActiveX.";
  }
  return null;
}

/** Hôtes publics reconnus pour les redirections (jamais l'en-tête Host d'une requête inconnue). */
export function trustedHosts(env: Record<string, string | undefined>): string[] {
  const hosts = new Set<string>(["apecov-ux.cm", "www.apecov-ux.cm"]);
  for (const v of [env.CANONICAL_HOST, env.RENDER_EXTERNAL_HOSTNAME]) if (v) hosts.add(v.toLowerCase());
  for (const u of [env.APP_URL, env.RENDER_EXTERNAL_URL]) {
    if (!u) continue;
    try {
      hosts.add(new URL(u).host.toLowerCase());
    } catch {
      /* adresse mal formée ignorée */
    }
  }
  return [...hosts];
}

/** Hôte à utiliser dans une redirection : celui de la requête s'il est reconnu, sinon l'hôte public principal. */
export function redirectHost(requestHost: string, env: Record<string, string | undefined>): string {
  const hosts = trustedHosts(env);
  if (hosts.includes(requestHost)) return requestHost;
  const primary = env.CANONICAL_HOST || (env.APP_URL ? safeHost(env.APP_URL) : "") || env.RENDER_EXTERNAL_HOSTNAME || (env.RENDER_EXTERNAL_URL ? safeHost(env.RENDER_EXTERNAL_URL) : "");
  return (primary || "apecov-ux.cm").toLowerCase();
}

function safeHost(u: string): string {
  try {
    return new URL(u).host;
  } catch {
    return "";
  }
}
