/**
 * Audit d'accessibilité (axe-core, WCAG 2.2 A/AA dont contraste) en thème clair et sombre,
 * et contrôle du débordement horizontal à 360 px de large.
 * Usage : BASE_URL=http://localhost:10000 node tests/e2e/a11y.cjs
 */
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.BASE_URL || "http://localhost:10000";
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const PUBLIC = ["/", "/a-propos", "/statuts", "/reglement-interieur", "/actualites", "/actualites/lancement-plateforme-apecov", "/adhesion", "/contact", "/confidentialite", "/conditions-generales", "/connexion", "/mot-de-passe-oublie", "/page-inexistante"];
const PRIVATE = ["/espace", "/espace/profil", "/espace/membres", "/espace/cotisations", "/espace/finances", "/espace/assistances", "/espace/reunions", "/espace/elections", "/espace/documents", "/espace/rapports", "/espace/audience", "/espace/securite"];

async function audit(page, url) {
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
    return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes.slice(0, 3).map((n) => n.target.join(" ") + " :: " + (n.failureSummary || "").split("\n").slice(1, 2).join("")) }));
  });
  return r;
}

(async () => {
  const browser = await chromium.launch();
  const report = { violations: [], overflow: [] };
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ bypassCSP: true, viewport: { width: 1366, height: 900 } });
    await ctx.addCookies([{ name: "apecov_theme", value: theme, url: BASE }, { name: "apecov_consent", value: "refuse", url: BASE }]);
    const page = await ctx.newPage();
    for (const url of PUBLIC) for (const v of await audit(page, url)) report.violations.push({ theme, url, ...v });
    await page.goto(BASE + "/connexion", { waitUntil: "networkidle" });
    await page.getByLabel(/^Adresse e-mail/).fill(process.env.A11Y_USER || "president@demo.apecov-ux.cm");
    await page.getByLabel(/^Mot de passe\s*\*?$/).fill(process.env.A11Y_PASS || "Demo-Apecov-2026!");
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/connexion")), page.getByRole("button", { name: "Se connecter" }).click()]);
    for (const url of PRIVATE) for (const v of await audit(page, url)) report.violations.push({ theme, url, ...v });
    await ctx.close();
  }
  // Débordement horizontal sur petit téléphone
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  await ctx.addCookies([{ name: "apecov_consent", value: "refuse", url: BASE }]);
  const page = await ctx.newPage();
  for (const url of PUBLIC) {
    await page.goto(BASE + url, { waitUntil: "networkidle" });
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    if (o.sw > o.cw + 1) report.overflow.push({ url, ...o });
  }
  await browser.close();
  const out = process.env.A11Y_REPORT || path.join(process.cwd(), "a11y-report.json");
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  const byRule = {};
  for (const v of report.violations) byRule[`${v.id} (${v.impact})`] = (byRule[`${v.id} (${v.impact})`] || 0) + v.nodes;
  console.log(`Pages auditées : ${(PUBLIC.length + PRIVATE.length) * 2} (clair + sombre)`);
  console.log(`Violations : ${report.violations.length}`, byRule);
  console.log(`Débordements à 360 px : ${report.overflow.length}`, report.overflow);
  process.exit(report.violations.length || report.overflow.length ? 1 : 0);
})();
