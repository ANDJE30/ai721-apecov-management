/**
 * Vérificateur de liens : parcourt la vitrine puis l'espace connecté, teste chaque lien interne
 * (pages, images, documents) et le plan du site. Échoue s'il trouve un lien cassé.
 * Usage : BASE_URL=http://localhost:10000 node tests/e2e/check-links.cjs
 */
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL || "http://localhost:10000";
const MAX_PAGES = Number(process.env.MAX_PAGES || 400);

async function crawl(page, starts, allow) {
  const queue = [...starts];
  const seen = new Set(queue);
  const results = new Map();
  let visited = 0;
  while (queue.length && visited < MAX_PAGES) {
    const url = queue.shift();
    const res = await page.goto(BASE + url, { waitUntil: "domcontentloaded" }).catch((e) => ({ status: () => 0, err: e }));
    visited++;
    results.set(url, res.status());
    if (res.status() >= 400 || res.status() === 0) continue;
    const ct = (await res.headerValue?.("content-type")) ?? "";
    if (ct && !ct.includes("text/html")) continue;
    const refs = await page.$$eval("a[href], img[src], link[rel~='icon'][href], link[rel='manifest'][href]", (els) =>
      els.map((e) => e.getAttribute("href") ?? e.getAttribute("src")),
    );
    for (const raw of refs) {
      if (!raw || raw.startsWith("#") || /^(mailto:|tel:|javascript:|data:|blob:)/.test(raw)) continue;
      let u;
      try {
        u = new URL(raw, BASE + url);
      } catch {
        results.set(`${raw} (sur ${url})`, -1);
        continue;
      }
      if (u.origin !== new URL(BASE).origin) continue; // liens externes : non testés ici
      const rel = u.pathname + u.search;
      if (/\/_next\/image/.test(rel)) continue;
      if (!seen.has(rel)) {
        seen.add(rel);
        if (allow(rel)) queue.push(rel);
        else {
          const r = await page.request.get(BASE + rel, { maxRedirects: 5 });
          results.set(rel, r.status());
        }
      }
    }
  }
  return results;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.addCookies([{ name: "apecov_consent", value: "refuse", url: BASE }]);
  const page = await ctx.newPage();
  // 1. Vitrine (+ toutes les URL du plan du site)
  const sitemap = await (await page.request.get(`${BASE}/sitemap.xml`)).text();
  const fromSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const pub = await crawl(page, ["/", ...fromSitemap.filter((p) => p !== "/")], (p) => !p.startsWith("/espace") && !/\.(pdf|png|jpg|ico|webmanifest|xml|txt)$/.test(p.split("?")[0]));
  // 2. Espace connecté (compte du Président)
  await page.goto(`${BASE}/connexion`, { waitUntil: "networkidle" });
  await page.getByLabel(/^Adresse e-mail/).fill(process.env.LINK_USER || "president@demo.apecov-ux.cm");
  await page.getByLabel(/^Mot de passe\s*\*?$/).fill(process.env.LINK_PASS || "Demo-Apecov-2026!");
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/connexion")), page.getByRole("button", { name: "Se connecter" }).click()]);
  const priv = await crawl(page, ["/espace"], (p) => p.startsWith("/espace") && !/\/export|\/fichiers\/|\/documents\/[0-9a-f-]{36}$/.test(p));
  await browser.close();
  const all = new Map([...pub, ...priv]);
  const broken = [...all].filter(([, s]) => s >= 400 || s <= 0);
  console.log(`Liens et ressources vérifiés : ${all.size} (vitrine ${pub.size}, espace ${priv.size})`);
  if (broken.length) console.log("Liens cassés :", broken);
  else console.log("Aucun lien cassé.");
  process.exit(broken.length ? 1 : 0);
})();
