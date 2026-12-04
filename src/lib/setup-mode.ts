/**
 * Mode « mise en service » : en production, tant que DATABASE_URL est vide, l'application démarre
 * quand même et chaque page affiche ce qui manque, au lieu d'un déploiement en échec et d'un lien muet.
 * Dès que la base est renseignée (puis redéployée), le site normal reprend.
 */
import { normalizeDatabaseUrl } from "@/db/url";

export function setupMode(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV === "production" && !normalizeDatabaseUrl(env.DATABASE_URL);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function setupPageHtml(env: Record<string, string | undefined> = process.env): string {
  const missing = ["DATABASE_URL"];
  if ((env.APP_SECRET ?? "").length < 32) missing.push("APP_SECRET");
  const items = missing.map((m) => `<code>${esc(m)}</code>`).join(" et ");
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>APECOV · mise en service</title>
<style>
:root{--navy:#0f2a4a;--orange:#e8772e;--ink:#1d2733;--muted:#5b6573;--bg:#f6f7f9;--card:#fff}
@media (prefers-color-scheme:dark){:root{--ink:#e8edf3;--muted:#a9b4c2;--bg:#0b1624;--card:#13233a}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:620px;width:100%;background:var(--card);border-radius:14px;border-top:6px solid var(--orange);padding:28px 24px;box-shadow:0 6px 24px rgba(15,42,74,.12)}
h1{margin:0 0 4px;font-size:1.5rem;color:var(--orange)}p{margin:.7em 0}.lead{color:var(--muted);margin-top:0}
ol{padding-left:1.2em}li{margin:.35em 0}code{background:rgba(232,119,46,.12);padding:1px 6px;border-radius:5px;font-size:.92em}
footer{margin-top:20px;font-size:.85rem;color:var(--muted)}
</style></head>
<body><main>
<h1>APECOV · mise en service</h1>
<p class="lead">Association du Personnel du Collège François-Xavier Vogt, Yaoundé</p>
<p>Le site est installé mais n'est pas encore relié à sa base de données. Il ouvrira normalement dès que la configuration sera terminée.</p>
<p><strong>Pour l'administrateur</strong>, dans Render (service <code>apecov-ux</code>, onglet <em>Environment</em>), renseignez ${items} :</p>
<ol>
<li><code>DATABASE_URL</code> : l'adresse de la base PostgreSQL, qui commence par <code>postgresql://</code> (base Render : <em>Internal Database URL</em> ; base Neon : bouton <em>Connect</em>).</li>
${missing.includes("APP_SECRET") ? "<li><code>APP_SECRET</code> : bouton <em>Generate</em> de Render.</li>" : ""}
<li><em>Save</em>, puis <em>Manual Deploy</em> → <em>Deploy latest commit</em>.</li>
</ol>
<footer>Une application AI721 · « Per ardua, ad astra »</footer>
</main></body></html>`;
}
