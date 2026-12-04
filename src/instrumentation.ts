/**
 * Contrôle au démarrage du serveur, en production :
 * - DATABASE_URL vide : démarrage en mode « mise en service » (chaque page dit ce qui manque) ;
 * - base renseignée : refus de démarrer sans APP_SECRET solide ou avec une adresse de base illisible.
 *   Sur Render, un déploiement qui échoue ainsi laisse la version précédente en service.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { databaseUrlProblem, normalizeDatabaseUrl } = await import("./db/url");
  const dbUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!dbUrl) {
    console.warn("[demarrage] DATABASE_URL vide : mode « mise en service ». Renseignez la base dans Render > Environment, puis redéployez.");
    return;
  }
  const problems: string[] = [];
  if ((process.env.APP_SECRET ?? "").length < 32) problems.push("APP_SECRET absent ou trop court (32 caractères minimum)");
  const p = databaseUrlProblem(dbUrl);
  if (p) problems.push(p);
  if (problems.length) throw new Error(`Configuration de production invalide : ${problems.join(" ; ")}.`);
}
