/**
 * Captures d'écran du manuel. Base de démonstration neuve requise (scripts/reset-dev-db.sh).
 * Usage : node docs/build/captures.cjs <dossier> <jeton de carte> [BASE_URL]
 */
const { chromium, devices } = require("playwright");
const OTPAuth = require("otpauth");
const OUT = process.argv[2];
const TOKEN = process.argv[3];
const BASE = process.argv[4] || "http://localhost:10000";
const DEMO = "Demo-Apecov-2026!";
const UA = [
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  "Mozilla/5.0 (Linux; Android 13; SM-T220) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
];

(async () => {
  const b = await chromium.launch();
  async function ctx(opts = {}, consent = "refuse") {
    const c = await b.newContext({ viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1.5, ...opts });
    if (consent) await c.addCookies([{ name: "apecov_consent", value: consent, url: BASE }]);
    return { c, p: await c.newPage() };
  }
  async function shot(p, name, full = false) {
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(250);
    await p.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 82, fullPage: full });
    console.log(name);
  }
  // Double authentification des signataires : secret lu à l'enrôlement, un code neuf par connexion (anti-rejeu).
  const secrets = {};
  const lastStep = {};
  async function totpCode(email) {
    let step = Math.floor(Date.now() / 30000);
    if (lastStep[email] !== undefined && step <= lastStep[email]) {
      await new Promise((r) => setTimeout(r, (lastStep[email] + 1) * 30000 - Date.now() + 300));
      step = Math.floor(Date.now() / 30000);
    }
    lastStep[email] = step;
    return new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secrets[email]), digits: 6, period: 30 }).generate();
  }
  async function enroll(p, email, before) {
    await p.getByRole("button", { name: "Configurer la double authentification" }).click();
    const key = p.locator("p", { hasText: "Clé manuelle" }).locator("code");
    await key.waitFor();
    if (before) await before();
    secrets[email] = (await key.innerText()).trim();
    await p.getByLabel(/^Code à 6 chiffres/).fill(await totpCode(email));
    await p.getByRole("button", { name: "Activer" }).click();
    await p.getByText("Double authentification activée").waitFor();
  }
  async function login(p, email, pw = DEMO, hooks = {}) {
    await p.goto(`${BASE}/connexion`, { waitUntil: "networkidle" });
    await p.getByLabel(/^Adresse e-mail/).fill(email);
    await p.getByLabel(/^Mot de passe\s*\*?$/).fill(pw);
    await Promise.all([p.waitForURL((u) => u.pathname !== "/connexion"), p.getByRole("button", { name: "Se connecter" }).click()]);
    if (p.url().includes("/connexion/verification")) {
      await p.getByLabel(/^Code de vérification/).fill(await totpCode(email));
      if (hooks.verification) await hooks.verification();
      await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/connexion")), p.getByRole("button", { name: "Valider" }).click()]);
    }
    await p.reload({ waitUntil: "networkidle" });
    if (p.url().includes("double=obligatoire")) {
      if (hooks.mandatory) await hooks.mandatory();
      await enroll(p, email);
    }
  }

  // Trafic de démonstration pour le tableau Audience (visiteurs ayant accepté la mesure)
  const pages = ["/", "/statuts", "/reglement-interieur", "/actualites", "/adhesion", "/a-propos", "/contact", "/actualites/lancement-plateforme-apecov"];
  for (let i = 0; i < UA.length; i++) {
    const { c, p } = await ctx({ userAgent: UA[i] }, "accepte");
    for (const [k, path] of pages.entries()) {
      if ((k + i) % 3 === 2) continue;
      await p.goto(BASE + path, { waitUntil: "networkidle", referer: k === 0 && i % 2 === 0 ? "https://www.google.cm/" : undefined });
      await p.waitForTimeout(150);
    }
    await c.close();
  }

  // Vitrine
  let { c, p } = await ctx({}, null);
  await p.goto(BASE);
  await shot(p, "08-bandeau-cookies");
  await c.close();
  ({ c, p } = await ctx());
  await p.goto(BASE); await shot(p, "01-accueil");
  await p.goto(`${BASE}/statuts`); await shot(p, "02-statuts");
  await p.goto(`${BASE}/reglement-interieur#article-13`); await shot(p, "03-reglement");
  await p.goto(`${BASE}/adhesion`); await shot(p, "04-adhesion");
  await p.goto(`${BASE}/connexion`); await shot(p, "05-connexion");
  await p.goto(`${BASE}/conditions-generales`); await shot(p, "09-conditions-generales");
  await p.goto(`${BASE}/confidentialite#cookies`); await shot(p, "09b-confidentialite-cookies");
  await p.goto(`${BASE}/une-adresse-inexistante`); await shot(p, "18-page-404");
  await p.goto(`${BASE}/securite`); await shot(p, "60-securite-signalement");
  await p.goto(`${BASE}/contact`, { waitUntil: "networkidle" });
  await p.getByLabel(/^E-mail/).fill("pas-un-email");
  await p.getByRole("button", { name: /Envoyer/ }).click();
  await p.getByText("Certains champs sont à corriger").waitFor();
  await shot(p, "19-validation-formulaire");
  await c.close();
  ({ c, p } = await ctx({ ...devices["iPhone 13"], deviceScaleFactor: 2 }));
  await p.goto(BASE); await shot(p, "06-mobile-accueil");
  await p.getByRole("button", { name: "Ouvrir le menu" }).click(); await shot(p, "07-mobile-menu");
  await c.close();

  // Membre
  ({ c, p } = await ctx());
  await login(p, "membre@demo.apecov-ux.cm");
  await p.goto(`${BASE}/espace`); await shot(p, "10-membre-tableau-de-bord");
  await p.goto(`${BASE}/espace/profil`); await shot(p, "11-membre-situation");
  await p.goto(`${BASE}/espace/profil?onglet=carte`); await shot(p, "12-membre-carte");
  await p.goto(`${BASE}/espace/profil?onglet=declarer`); await shot(p, "13-membre-declarer");
  await p.goto(`${BASE}/espace/assistances/nouvelle`); await shot(p, "14-membre-assistance");
  await p.goto(`${BASE}/espace/elections`);
  const eh = await p.locator('main a[href^="/espace/elections/"]').first().getAttribute("href");
  await p.goto(`${BASE}${eh}`); await shot(p, "15-membre-vote");
  await c.close();
  ({ c, p } = await ctx({ ...devices["iPhone 13"], deviceScaleFactor: 2 }));
  await login(p, "membre@demo.apecov-ux.cm");
  await p.goto(`${BASE}/espace`); await shot(p, "16-mobile-espace");
  await p.getByRole("button", { name: "Ouvrir le menu" }).click(); await shot(p, "17-mobile-espace-menu");
  await c.close();

  // Trésorier
  ({ c, p } = await ctx());
  await login(p, "tresorier@demo.apecov-ux.cm");
  await p.goto(`${BASE}/espace/cotisations`, { waitUntil: "networkidle" }); await shot(p, "20-tresorier-cotisations");
  await p.getByRole("button", { name: "Encaisser" }).click(); await shot(p, "21-tresorier-encaisser");
  await p.keyboard.press("Escape");
  await p.goto(`${BASE}/espace/cotisations?onglet=attente`); await shot(p, "22-tresorier-declarations");
  await p.goto(`${BASE}/espace/cotisations?onglet=historique`);
  const rh = await p.locator('a[href^="/espace/recus/"]').first().getAttribute("href");
  await p.goto(`${BASE}${rh}`); await shot(p, "23-recu");
  await p.goto(`${BASE}/espace/finances`); await shot(p, "24-tresorerie-journal");
  await p.goto(`${BASE}/espace/finances?onglet=ordres`);
  const oh = await p.locator('a[href^="/espace/finances/ordres/"]').first().getAttribute("href");
  await p.goto(`${BASE}${oh}`); await shot(p, "25-ordre-paiement");
  await p.goto(`${BASE}/espace/finances?onglet=budget`); await shot(p, "26-budget");
  await p.goto(`${BASE}/espace/contributions`);
  const ch = await p.locator('main a[href^="/espace/contributions/"]').first().getAttribute("href");
  await p.goto(`${BASE}${ch}`); await shot(p, "27-main-levee");
  await c.close();

  // Président
  ({ c, p } = await ctx());
  await login(p, "president@demo.apecov-ux.cm", DEMO, { mandatory: () => shot(p, "58-2fa-obligatoire") });
  await p.goto(`${BASE}/espace`); await shot(p, "30-bureau-tableau-de-bord", true);
  await p.goto(`${BASE}/espace/assistances`); await shot(p, "31-assistances");
  const ah = await p.locator('main a[href^="/espace/assistances/"]:not([href$="nouvelle"])').first().getAttribute("href");
  await p.goto(`${BASE}${ah}`); await shot(p, "32-assistance-detail");
  await c.close();

  // Secrétaire général
  ({ c, p } = await ctx());
  await login(p, "sg@demo.apecov-ux.cm");
  await p.goto(`${BASE}/espace/membres`); await shot(p, "40-membres");
  const mh = await p.locator('main a[href^="/espace/membres/"]:not([href$="nouveau"]):not([href$="export"])').first().getAttribute("href");
  await p.goto(`${BASE}${mh}`); await shot(p, "41-fiche-membre");
  await p.goto(`${BASE}/espace/reunions`);
  const mtg = await p.locator('main a[href^="/espace/reunions/"]').nth(1).getAttribute("href");
  await p.goto(`${BASE}${mtg}`); await shot(p, "42-reunion");
  await p.goto(`${BASE}/espace/bureau`); await shot(p, "43-bureau-emi");
  await p.goto(`${BASE}/espace/textes`); await shot(p, "44-textes");
  await p.goto(`${BASE}/espace/communication?onglet=demandes`); await shot(p, "45-communication");
  await p.goto(`${BASE}/espace/rapports?onglet=financier`); await shot(p, "46-rapports");
  await p.goto(`${BASE}/espace/documents`); await shot(p, "47-documents");
  await p.goto(`${BASE}/espace/audience?jours=7`); await shot(p, "57-audience");
  await c.close();

  // Commissaire aux comptes
  ({ c, p } = await ctx());
  await login(p, "commissaire@demo.apecov-ux.cm");
  await p.goto(`${BASE}/espace/finances?onglet=bilan`); await shot(p, "48-commissaire-bilan");
  await c.close();

  // Administrateur (mot de passe provisoire de la base neuve)
  ({ c, p } = await ctx());
  await login(p, "admin@apecov-ux.cm", "Admin-Apecov-2026!");
  await shot(p, "50-admin-premier-mot-de-passe");
  await p.getByLabel(/^Mot de passe actuel/).fill("Admin-Apecov-2026!");
  await p.getByLabel(/^Nouveau mot de passe/).fill("Mvog-Ada-Soleil-2026!");
  await p.getByLabel(/^Confirmation/).fill("Mvog-Ada-Soleil-2026!");
  await Promise.all([p.waitForURL("**/espace/securite?mdp=1"), p.getByRole("button", { name: "Changer le mot de passe" }).click()]);
  await p.goto(`${BASE}/espace/securite?double=obligatoire`);
  await enroll(p, "admin@apecov-ux.cm", () => shot(p, "51-admin-2fa"));
  await shot(p, "51b-codes-secours");
  await p.goto(`${BASE}/espace/administration/utilisateurs`); await shot(p, "52-admin-comptes");
  await p.goto(`${BASE}/espace/administration/parametres`); await shot(p, "53-admin-parametres");
  const sec = p.locator("section.card").filter({ has: p.getByRole("heading", { name: "Sécurité des comptes" }) }).first();
  await sec.scrollIntoViewIfNeeded();
  await sec.screenshot({ path: `${OUT}/53b-politique-2fa.jpg`, type: "jpeg", quality: 82 });
  console.log("53b-politique-2fa");
  await p.goto(`${BASE}/espace/administration/audit`); await shot(p, "54-admin-audit");
  await p.goto(`${BASE}/espace/administration/audit?verifier=1`); await shot(p, "54b-audit-integrite");
  await c.close();

  // Mode sombre
  ({ c, p } = await ctx());
  await c.addCookies([{ name: "apecov_theme", value: "dark", url: BASE }]);
  await login(p, "tresorier@demo.apecov-ux.cm", DEMO, { verification: () => shot(p, "59-2fa-verification") });
  await p.goto(`${BASE}/espace`); await shot(p, "55-mode-sombre");
  await c.close();

  // Vérification de carte
  ({ c, p } = await ctx({ ...devices["iPhone 13"], deviceScaleFactor: 2 }));
  await p.goto(`${BASE}/verifier/${TOKEN}`); await shot(p, "56-verification-carte");
  await c.close();
  await b.close();
})();
