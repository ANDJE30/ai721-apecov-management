/**
 * Choix du chiffrement de la connexion PostgreSQL.
 * - base locale ou sslmode=disable : pas de TLS ;
 * - URL interne Render (hôte sans domaine, ex. dpg-xxxx-a) : réseau privé Render, TLS non exigé ;
 * - tout autre hôte (Neon, Render externe, Supabase…) : TLS obligatoire.
 */
export function sslFor(url: string): false | "require" {
  if (/sslmode=disable/.test(url)) return false;
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return "require";
  }
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return false;
  if (!host.includes(".")) return false;
  return "require";
}
