/**
 * Lecture tolérante de DATABASE_URL et explication claire des erreurs de connexion.
 * Utilisé par l'application, la migration et l'initialisation (scripts/), donc sans "server-only".
 */

/**
 * Corrige les erreurs de copier-coller les plus fréquentes depuis la console Neon ou un fichier .env :
 * espaces, retour à la ligne, préfixe « DATABASE_URL= », commande « psql '…' », guillemets.
 */
export function normalizeDatabaseUrl(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  let u = raw.replace(/[\r\n]+/g, " ").trim();
  u = u.replace(/^(?:export\s+)?DATABASE_URL\s*=\s*/i, "");
  u = u.replace(/^psql\s+/i, "").trim();
  for (let i = 0; i < 2; i++) {
    const q = u[0];
    if ((q === "'" || q === '"') && u.endsWith(q) && u.length > 1) u = u.slice(1, -1).trim();
  }
  return u || undefined;
}

/** Message d'erreur si l'URL n'a pas la forme attendue, sinon null. */
export function databaseUrlProblem(url: string): string | null {
  if (!/^postgres(?:ql)?:\/\//i.test(url)) {
    return "DATABASE_URL doit commencer par postgresql:// (copiez la chaîne de connexion Neon, sans « psql » ni guillemets)";
  }
  try {
    const u = new URL(url);
    if (!u.hostname) return "DATABASE_URL ne contient pas de nom d'hôte";
  } catch {
    return "DATABASE_URL n'est pas une adresse valide (caractère spécial non encodé dans le mot de passe ?)";
  }
  return null;
}

/** Hôte et base, sans identifiant ni mot de passe : affichable dans les journaux. */
export function describeDatabaseUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.port ? `:${u.port}` : ""}${u.pathname || ""}`;
  } catch {
    return "(adresse illisible)";
  }
}

type ErrLike = { code?: string; message?: string; cause?: unknown };

function chain(err: unknown): ErrLike[] {
  const out: ErrLike[] = [];
  let cur: unknown = err;
  for (let i = 0; cur && typeof cur === "object" && i < 6; i++) {
    out.push(cur as ErrLike);
    cur = (cur as ErrLike).cause;
  }
  return out;
}

/** Cause racine d'une erreur de base, en français, sans aucune donnée secrète. */
export function explainDatabaseError(err: unknown): string {
  const errs = chain(err);
  const codes = errs.map((e) => e.code).filter(Boolean) as string[];
  const text = errs.map((e) => e.message ?? "").join(" | ");
  const has = (c: string) => codes.includes(c);
  if (has("28P01") || /password authentication failed/i.test(text)) {
    return "mot de passe refusé par PostgreSQL : la chaîne DATABASE_URL n'est plus valable (mot de passe changé dans Neon ?)";
  }
  if (has("28000") || /role .* does not exist/i.test(text)) return "utilisateur PostgreSQL inconnu ou non autorisé";
  if (has("3D000") || /database .* does not exist/i.test(text)) return "la base indiquée dans DATABASE_URL n'existe pas";
  if (has("ENOTFOUND") || has("EAI_AGAIN")) return "hôte introuvable : projet Neon supprimé ou adresse mal recopiée";
  if (has("ECONNREFUSED")) return "connexion refusée par le serveur PostgreSQL";
  if (has("ETIMEDOUT") || has("CONNECT_TIMEOUT") || /timeout/i.test(text)) return "le serveur PostgreSQL ne répond pas (délai dépassé)";
  if (/ssl|tls|certificate/i.test(text)) return "échec de la connexion chiffrée (SSL)";
  if (/endpoint .* (?:is disabled|could not be found)|project .* not found/i.test(text)) {
    return "base Neon désactivée ou supprimée";
  }
  if (/quota|exceeded|limit/i.test(text)) return "quota de l'hébergeur de la base dépassé";
  const root = errs[errs.length - 1];
  return (root?.message ?? String(err))
    .replace(/\s*params:[\s\S]*$/, "") // paramètres de requête Drizzle : jamais dans les journaux
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "postgresql://***")
    .slice(0, 300);
}

/** Erreurs passagères (base Neon en train de se réveiller, réseau) qui méritent un nouvel essai. */
export function isTransientDatabaseError(err: unknown): boolean {
  const codes = chain(err).map((e) => e.code);
  // ECONNREFUSED / ENOTFOUND : au premier déploiement, la base Render est créée en même temps que le site.
  const transient = ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "CONNECT_TIMEOUT", "EAI_AGAIN", "57P03"];
  return codes.some((c) => c !== undefined && transient.includes(c));
}
