/**
 * URL publique de l'application, sans barre finale.
 * Ordre : APP_URL (domaine définitif apecov-ux.cm) puis RENDER_EXTERNAL_URL
 * (adresse *.onrender.com fournie par Render) puis valeur par défaut.
 */
export function appUrl(): string {
  return (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "https://apecov-ux.cm").replace(/\/$/, "");
}
