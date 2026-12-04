/**
 * Contrôle au démarrage du serveur : en production, l'application refuse de démarrer sans secret
 * solide ni base de données. Sur Render, un déploiement qui échoue ainsi laisse la version
 * précédente en service.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const problems: string[] = [];
  if ((process.env.APP_SECRET ?? "").length < 32) problems.push("APP_SECRET absent ou trop court (32 caractères minimum)");
  const { databaseUrlProblem, normalizeDatabaseUrl } = await import("./db/url");
  const dbUrl = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!dbUrl) problems.push("DATABASE_URL absent");
  else {
    const p = databaseUrlProblem(dbUrl);
    if (p) problems.push(p);
  }
  if (problems.length) throw new Error(`Configuration de production invalide : ${problems.join(" ; ")}.`);
}
