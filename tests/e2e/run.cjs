/**
 * Tests de bout en bout (Playwright) sur une base fraîchement initialisée avec SEED_DEMO=true.
 * Usage : BASE_URL=http://localhost:3100 node tests/e2e/run.cjs
 */
const { chromium, devices } = require("playwright");
const assert = require("node:assert/strict");
const OTPAuth = require("otpauth");

const BASE = process.env.BASE_URL || "http://localhost:3100";
const DEMO = "Demo-Apecov-2026!";
const results = [];

async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t });
    console.log(`  ✓ ${name} (${Date.now() - t} ms)`);
  } catch (e) {
    results.push({ name, ok: false, error: String(e && e.message ? e.message : e) });
    console.log(`  ✗ ${name}\n    ${String(e && e.message ? e.message : e).split("\n").slice(0, 4).join("\n    ")}`);
  }
}

async function newPage(browser, opts = {}, consent = "refuse") {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, ...opts });
  // Choix de cookies déjà fait, sauf pour les scénarios qui testent le bandeau.
  if (consent) await ctx.addCookies([{ name: "apecov_consent", value: consent, url: BASE }]);
  const page = await ctx.newPage();
  page.errors = [];
  page.on("console", (m) => m.type() === "error" && page.errors.push(m.text()));
  page.on("pageerror", (e) => page.errors.push(String(e)));
  return { ctx, page };
}

/** Champ par libellé exact, astérisque d'obligation toléré. */
function L(scope, text) {
  const esc = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return scope.getByLabel(new RegExp(`^${esc}\\s*\\*?$`));
}

/** Secrets TOTP des comptes enrôlés pendant les tests, et dernier pas de 30 s utilisé (anti-rejeu côté serveur). */
const totpSecrets = {};
const lastStep = {};
async function totpCode(email) {
  let step = Math.floor(Date.now() / 30000);
  if (lastStep[email] !== undefined && step <= lastStep[email]) {
    await new Promise((r) => setTimeout(r, (lastStep[email] + 1) * 30000 - Date.now() + 300));
    step = Math.floor(Date.now() / 30000);
  }
  lastStep[email] = step;
  return new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(totpSecrets[email]), digits: 6, period: 30 }).generate();
}

/** Enrôlement imposé : lit la clé manuelle affichée, calcule le code et active la double authentification. */
async function enrollTwoFactor(page, email) {
  await page.getByRole("button", { name: "Configurer la double authentification" }).click();
  const key = page.locator("p", { hasText: "Clé manuelle" }).locator("code");
  await key.waitFor();
  totpSecrets[email] = (await key.innerText()).trim();
  await L(page, "Code à 6 chiffres").fill(await totpCode(email));
  await page.getByRole("button", { name: "Activer" }).click();
  await page.getByText("Double authentification activée").waitFor();
}

async function login(page, email, password) {
  await page.goto(`${BASE}/connexion`, { waitUntil: "networkidle" });
  await L(page, "Adresse e-mail").fill(email);
  await L(page, "Mot de passe").fill(password);
  await Promise.all([page.waitForURL((u) => u.pathname !== "/connexion", { timeout: 15000 }), page.getByRole("button", { name: "Se connecter" }).click()]);
  if (page.url().includes("/connexion/verification")) {
    await L(page, "Code de vérification").fill(await totpCode(email));
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 15000 }), page.getByRole("button", { name: "Valider" }).click()]);
  }
  // La redirection vers l'enrôlement imposé peut suivre la première navigation côté client :
  // un rechargement la rend immédiate (redirection serveur).
  await page.reload({ waitUntil: "networkidle" });
  if (page.url().includes("double=obligatoire")) await enrollTwoFactor(page, email);
}

async function noIncident(page) {
  const txt = await page.locator("body").innerText();
  assert.ok(!txt.includes("Un incident est survenu"), `Erreur affichée sur ${page.url()}`);
}

(async () => {
  const browser = await chromium.launch();
  console.log(`Tests E2E sur ${BASE}`);

  await step("Vitrine : pages publiques sans erreur console (CSP respectée)", async () => {
    const { ctx, page } = await newPage(browser);
    for (const p of ["/", "/a-propos", "/statuts", "/reglement-interieur", "/actualites", "/adhesion", "/contact", "/confidentialite"]) {
      const res = await page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
      assert.equal(res.status(), 200, p);
      await noIncident(page);
    }
    assert.deepEqual(page.errors, []);
    await ctx.close();
  });

  await step("Vitrine mobile : menu hamburger fonctionnel", async () => {
    const { ctx, page } = await newPage(browser, { ...devices["iPhone 13"] });
    await page.goto(`${BASE}/`);
    await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    await page.locator("#menu-mobile").getByRole("link", { name: "Statuts" }).click();
    await page.waitForURL("**/statuts");
    await ctx.close();
  });

  await step("Cookies : le bandeau s'affiche, le refus est mémorisé et rien n'est mesuré", async () => {
    const { ctx, page } = await newPage(browser, {}, null);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const banner = page.getByRole("region", { name: "Consentement aux cookies" });
    await banner.waitFor();
    let beacons = 0;
    page.on("request", (r) => r.url().includes("/api/audience") && beacons++);
    await banner.getByRole("button", { name: "Refuser" }).click();
    await banner.waitFor({ state: "detached" });
    await page.goto(`${BASE}/statuts`, { waitUntil: "networkidle" });
    assert.equal(await page.getByRole("region", { name: "Consentement aux cookies" }).count(), 0);
    assert.equal(beacons, 0, "aucune mesure après refus");
    await ctx.close();
  });

  await step("Cookies : après acceptation, les pages vues sont mesurées sans cookie traceur", async () => {
    // Navigateur ordinaire : les robots et navigateurs « headless » ne sont jamais comptés.
    const ua = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
    const { ctx, page } = await newPage(browser, { userAgent: ua }, null);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.getByRole("region", { name: "Consentement aux cookies" }).getByRole("button", { name: "Accepter" }).click();
    await page.getByRole("region", { name: "Consentement aux cookies" }).waitFor({ state: "detached" });
    const sent = page.waitForRequest((r) => r.url().includes("/api/audience"));
    await page.goto(`${BASE}/actualites`, { waitUntil: "networkidle" });
    await sent;
    const names = (await ctx.cookies()).map((c) => c.name).sort();
    assert.deepEqual(names, ["apecov_consent"], `cookies présents : ${names}`);
    await ctx.close();
  });

  await step("Pages légales, 404 personnalisée et référencement", async () => {
    const { ctx, page } = await newPage(browser);
    for (const p of ["/confidentialite", "/conditions-generales"]) {
      const r = await page.goto(`${BASE}${p}`);
      assert.equal(r.status(), 200, p);
    }
    await page.getByText("Droit applicable").waitFor();
    const r404 = await page.goto(`${BASE}/cette-page-nexiste-pas`);
    assert.equal(r404.status(), 404);
    await page.getByText("Cette page n'existe pas").waitFor();
    await page.goto(`${BASE}/`);
    for (const sel of ['meta[property="og:image"]', 'meta[name="twitter:card"]', 'link[rel="canonical"]', 'meta[name="description"]', 'script[type="application/ld+json"]', 'link[rel="icon"]']) {
      assert.ok((await page.locator(sel).count()) > 0, `absent : ${sel}`);
    }
    const sm = await page.request.get(`${BASE}/sitemap.xml`);
    assert.ok((await sm.text()).includes("/conditions-generales"));
    const robots = await (await page.request.get(`${BASE}/robots.txt`)).text();
    assert.ok(robots.includes("Disallow: /espace") && robots.includes("Sitemap:"));
    const og = await page.request.get(`${BASE}/opengraph-image.png`);
    assert.equal(og.status(), 200);
    await ctx.close();
  });

  await step("HTTPS forcé : une requête HTTP est redirigée en 308 vers HTTPS", async () => {
    const { ctx, page } = await newPage(browser);
    const r = await page.request.get(`${BASE}/statuts`, { headers: { "x-forwarded-proto": "http", "x-forwarded-host": "apecov-ux.cm" }, maxRedirects: 0 });
    assert.equal(r.status(), 308);
    assert.equal(r.headers()["location"], "https://apecov-ux.cm/statuts");
    await ctx.close();
  });

  await step("Formulaires : validation immédiate dans le navigateur, en français", async () => {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${BASE}/contact`, { waitUntil: "networkidle" });
    let posted = 0;
    page.on("request", (r) => r.method() === "POST" && posted++);
    await page.getByRole("button", { name: /Envoyer/ }).click();
    await page.getByText("Certains champs sont à corriger").waitFor();
    assert.ok((await page.getByText("Champ obligatoire.").count()) >= 3);
    await L(page, "E-mail").fill("pas-un-email");
    await page.getByRole("button", { name: /Envoyer/ }).click();
    await page.getByText("Adresse e-mail invalide").waitFor();
    assert.equal(posted, 0, "aucun envoi tant que le formulaire est invalide");
    await ctx.close();
  });

  await step("Anti-spam : un message truffé de liens est refusé", async () => {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${BASE}/contact`, { waitUntil: "networkidle" });
    await L(page, "Nom complet").fill("Promo Express");
    await L(page, "E-mail").fill("promo@example.com");
    await L(page, "Objet").fill("Offre spéciale");
    await L(page, "Message").fill("Visitez https://a.example https://b.example https://c.example pour gagner.");
    await page.waitForTimeout(3200);
    await page.getByRole("button", { name: /Envoyer/ }).click();
    await page.getByText("n'a pas pu être envoyé").waitFor();
    await ctx.close();
  });

  await step("Accès protégé : /espace redirige vers la connexion", async () => {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${BASE}/espace/membres`);
    assert.ok(page.url().includes("/connexion?suite="), page.url());
    await ctx.close();
  });

  await step("Connexion refusée avec un mauvais mot de passe (message générique)", async () => {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${BASE}/connexion`);
    await L(page, "Adresse e-mail").fill("president@demo.apecov-ux.cm");
    await L(page, "Mot de passe").fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.getByText("Adresse e-mail ou mot de passe incorrect.").waitFor();
    await ctx.close();
  });

  await step("Formulaire d'adhésion public : enregistrement avec anti-robot", async () => {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${BASE}/adhesion`, { waitUntil: "networkidle" });
    await L(page, "Prénom(s)").fill("Jeanne");
    await L(page, "Nom").fill("Test");
    await L(page, "Téléphone").fill("6 99 00 11 22");
    await L(page, "Fonction au Collège Vogt").fill("Enseignante de musique");
    await page.getByLabel(/J'accepte/).check();
    await page.waitForTimeout(3200);
    await page.getByRole("button", { name: /Envoyer ma demande/ }).click();
    await page.getByText("Demande enregistrée").waitFor();
    await ctx.close();
  });

  // Administrateur : changement de mot de passe imposé
  const admin = await newPage(browser);
  await step("Administrateur : changement de mot de passe imposé à la première connexion", async () => {
    const { page } = admin;
    await login(page, "admin@apecov-ux.cm", "Admin-Apecov-2026!");
    assert.ok(page.url().includes("/espace/securite/mot-de-passe"), page.url());
    await L(page, "Mot de passe actuel (ou provisoire)").fill("Admin-Apecov-2026!");
    await L(page, "Nouveau mot de passe").fill("faible");
    await L(page, "Confirmation").fill("faible");
    await page.getByRole("button", { name: "Changer le mot de passe" }).click();
    await page.getByText("10 caractères minimum.").first().waitFor(); // arrêté dans le navigateur
    await L(page, "Nouveau mot de passe").fill("aaaaaaaaaaaa");
    await L(page, "Confirmation").fill("aaaaaaaaaaaa");
    await page.getByRole("button", { name: "Changer le mot de passe" }).click();
    await page.getByText("Mot de passe trop faible.").waitFor(); // refusé par le serveur
    await L(page, "Nouveau mot de passe").fill("Mvog-Ada-Soleil-2026!");
    await L(page, "Confirmation").fill("Mvog-Ada-Soleil-2026!");
    await Promise.all([page.waitForURL("**/espace/securite?mdp=1"), page.getByRole("button", { name: "Changer le mot de passe" }).click()]);
  });

  await step("Administrateur : double authentification imposée avant tout accès à la gestion", async () => {
    const { page } = admin;
    await page.goto(`${BASE}/espace/membres`);
    assert.ok(page.url().includes("/espace/securite?double=obligatoire"), page.url());
    await page.getByText("Double authentification obligatoire pour votre fonction").waitFor();
    await enrollTwoFactor(page, "admin@apecov-ux.cm");
    const res = await page.goto(`${BASE}/espace/membres`);
    assert.equal(res.status(), 200);
    assert.ok(page.url().endsWith("/espace/membres"), page.url());
    // Fonction soumise à l'obligation : la désactivation n'est pas proposée.
    await page.goto(`${BASE}/espace/securite`);
    await page.getByText("Obligatoire pour votre fonction.", { exact: false }).first().waitFor();
    assert.equal(await page.getByRole("button", { name: "Désactiver" }).count(), 0);
  });

  await step("Sécurité : un code TOTP déjà utilisé est refusé (anti-rejeu)", async () => {
    const a = await newPage(browser);
    const b = await newPage(browser);
    for (const { page } of [a, b]) {
      await page.goto(`${BASE}/connexion`, { waitUntil: "networkidle" });
      await L(page, "Adresse e-mail").fill("admin@apecov-ux.cm");
      await L(page, "Mot de passe").fill("Mvog-Ada-Soleil-2026!");
      await Promise.all([page.waitForURL("**/connexion/verification**"), page.getByRole("button", { name: "Se connecter" }).click()]);
    }
    const code = await totpCode("admin@apecov-ux.cm");
    await L(a.page, "Code de vérification").fill(code);
    await Promise.all([a.page.waitForURL((u) => u.pathname.startsWith("/espace")), a.page.getByRole("button", { name: "Valider" }).click()]);
    await L(b.page, "Code de vérification").fill(code);
    await b.page.getByRole("button", { name: "Valider" }).click();
    await b.page.getByText("Ce code a déjà servi").waitFor();
    assert.ok(b.page.url().includes("/connexion/verification"), b.page.url());
    await a.ctx.close();
    await b.ctx.close();
  });

  await step("Administrateur : toutes les pages de gestion s'affichent sans erreur", async () => {
    const { page } = admin;
    const pages = [
      "/espace", "/espace/membres", "/espace/membres/nouveau", "/espace/bureau", "/espace/reunions", "/espace/elections", "/espace/cotisations",
      "/espace/cotisations?onglet=attente", "/espace/cotisations?onglet=historique", "/espace/finances", "/espace/finances?onglet=ordres",
      "/espace/finances?onglet=budget", "/espace/finances?onglet=bilan", "/espace/contributions", "/espace/assistances", "/espace/assistances/nouvelle",
      "/espace/discipline", "/espace/documents", "/espace/patrimoine", "/espace/rapports", "/espace/rapports?onglet=en-regle",
      "/espace/rapports?onglet=financier", "/espace/rapports?onglet=assistances", "/espace/communication", "/espace/communication?onglet=demandes",
      "/espace/communication?onglet=messages", "/espace/textes", "/espace/textes?onglet=REGLEMENT", "/espace/administration/utilisateurs",
      "/espace/administration/parametres", "/espace/administration/audit", "/espace/notifications", "/espace/securite", "/espace/audience",
    ];
    for (const p of pages) {
      const res = await page.goto(`${BASE}${p}`);
      assert.equal(res.status(), 200, p);
      await noIncident(page);
    }
    // Pages de détail : premier lien de chaque liste
    for (const [list, sel] of [["/espace/membres", 'a[href^="/espace/membres/"]:not([href$="nouveau"]):not([href$="export"])'], ["/espace/reunions", 'a[href^="/espace/reunions/"]'], ["/espace/assistances", 'a[href^="/espace/assistances/"]:not([href$="nouvelle"])'], ["/espace/finances?onglet=ordres", 'a[href^="/espace/finances/ordres/"]'], ["/espace/contributions", 'a[href^="/espace/contributions/"]'], ["/espace/elections", 'a[href^="/espace/elections/"]']]) {
      await page.goto(`${BASE}${list}`);
      const href = await page.locator(`main ${sel}`).first().getAttribute("href");
      const res = await page.goto(`${BASE}${href}`);
      assert.equal(res.status(), 200, href);
      await noIncident(page);
    }
    assert.deepEqual(page.errors, []);
  });

  await step("Administrateur : export CSV des membres", async () => {
    const res = await admin.page.request.get(`${BASE}/espace/membres/export`);
    assert.equal(res.status(), 200);
    const body = await res.text();
    assert.ok(body.includes("Matricule;Nom"), body.slice(0, 80));
  });

  await step("Audience : les pages vues acceptées apparaissent dans le tableau de bord", async () => {
    const { page } = admin;
    await page.goto(`${BASE}/espace/audience?jours=7`);
    await page.getByText("Pages vues").first().waitFor();
    await page.getByText("/actualites").first().waitFor();
  });

  await step("Administrateur : la demande d'adhésion acceptée crée une fiche membre", async () => {
    const { page } = admin;
    await page.goto(`${BASE}/espace/communication?onglet=demandes`, { waitUntil: "networkidle" });
    page.once("dialog", (d) => d.accept());
    const row = page.locator("li", { hasText: "Jeanne TEST" });
    await row.getByRole("button", { name: "Accepter" }).click();
    await page.getByText("Acceptée").first().waitFor();
    await page.goto(`${BASE}/espace/membres?q=TEST`);
    await page.getByText("TEST Jeanne").waitFor();
  });

  // Membre ordinaire
  const member = await newPage(browser);
  let assistanceUrl = "";
  await step("Membre : connexion, situation et refus d'accès aux pages du Bureau", async () => {
    const { page } = member;
    await login(page, "membre@demo.apecov-ux.cm", DEMO);
    await page.goto(`${BASE}/espace/profil`);
    await page.getByText("Vous êtes en règle").or(page.getByText("En règle")).first().waitFor();
    await page.goto(`${BASE}/espace/membres`);
    assert.ok(page.url().includes("/espace?refus=1"), page.url());
    const res = await page.request.get(`${BASE}/espace/membres/export`);
    assert.equal(res.status(), 403);
    const res2 = await page.request.get(`${BASE}/espace/finances/export`);
    assert.equal(res2.status(), 403);
  });

  await step("Membre : déclaration d'un paiement Orange Money", async () => {
    const { page } = member;
    await page.goto(`${BASE}/espace/profil?onglet=declarer`, { waitUntil: "networkidle" });
    await L(page, "Référence de la transaction").fill("MP261130.0915.E2E001");
    await L(page, "Premier mois réglé").fill("2026-12");
    await page.getByRole("button", { name: "Envoyer la déclaration" }).click();
    await page.getByText("Déclaration envoyée pour 1 mois").waitFor();
  });

  await step("Membre : dépôt d'une demande d'assistance (naissance)", async () => {
    const { page } = member;
    await page.goto(`${BASE}/espace/assistances/nouvelle`, { waitUntil: "networkidle" });
    await L(page, "Événement").selectOption("NAISSANCE");
    await L(page, "Personne concernée").fill("Bébé ONANA");
    await L(page, "Lieu (cérémonie, inhumation…)").fill("Yaoundé");
    await Promise.all([page.waitForURL(/\/espace\/assistances\/[0-9a-f-]{36}\?depose=1/), page.getByRole("button", { name: "Déposer le dossier" }).click()]);
    assistanceUrl = page.url().split("?")[0];
    await page.getByText("Dossier déposé").waitFor();
  });

  await step("Membre : vote à bulletin secret, second vote impossible", async () => {
    const { page } = member;
    await page.goto(`${BASE}/espace/elections`);
    await page.locator('main a[href^="/espace/elections/"]').first().click();
    await page.waitForLoadState("networkidle");
    await page.locator('input[name="choice"]').first().check();
    await page.getByRole("button", { name: "Voter" }).click();
    await page.getByText("Vous avez voté. Merci.").waitFor();
    await page.reload();
    await page.getByText("Vous avez voté. Merci.").waitFor();
  });

  // Président et Trésorier : circuit assistance -> ordre de paiement -> double signature -> décaissement
  const president = await newPage(browser);
  const treasurer = await newPage(browser);
  let orderUrl = "";
  let receiptUrl = "";
  await step("Président : accorde l'assistance dans le délai", async () => {
    const { page } = president;
    await login(page, "president@demo.apecov-ux.cm", DEMO);
    await page.goto(assistanceUrl, { waitUntil: "networkidle" });
    await L(page, "Montant accordé (F CFA)").fill("20000");
    await L(page, "Message au membre").fill("Félicitations au couple.");
    await page.getByRole("button", { name: "Enregistrer la décision" }).click();
    await page.getByText("Décidé dans le délai").waitFor();
  });

  await step("Trésorier : valide la déclaration Mobile Money", async () => {
    const { page } = treasurer;
    await login(page, "tresorier@demo.apecov-ux.cm", DEMO);
    await page.goto(`${BASE}/espace/cotisations?onglet=attente`, { waitUntil: "networkidle" });
    const row = page.locator("tr", { hasText: "MP261130.0915.E2E001" });
    await row.getByRole("button", { name: "Valider" }).click();
    await row.waitFor({ state: "detached" });
  });

  await step("Trésorier : encaisse deux mois de cotisation en espèces et obtient le reçu", async () => {
    const { page } = treasurer;
    await page.goto(`${BASE}/espace/cotisations`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Encaisser" }).click();
    const dlg = page.locator("dialog[open]");
    const value = await dlg.locator('select[name="memberId"] option', { hasText: "TCHOUPO Armand" }).getAttribute("value");
    await L(dlg, "Membre").selectOption(value);
    await L(dlg, "Premier mois réglé").fill("2026-08");
    await L(dlg, "Dernier mois réglé").fill("2026-09");
    await dlg.getByRole("button", { name: "Enregistrer et générer le reçu" }).click();
    await dlg.getByText("2 paiements enregistrés").waitFor();
    receiptUrl = `${BASE}${await dlg.getByRole("link", { name: "Ouvrir le reçu" }).getAttribute("href")}`;
    await dlg.getByRole("link", { name: "Ouvrir le reçu" }).click();
    await page.getByText("Reçu de paiement").first().waitFor();
    await page.getByText("mille francs CFA").waitFor();
  });

  await step("Trésorier : crée l'ordre de paiement de l'assistance (1re signature)", async () => {
    const { page } = treasurer;
    await page.goto(assistanceUrl, { waitUntil: "networkidle" });
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Créer l'ordre de paiement" }).click();
    const link = page.locator('a[href^="/espace/finances/ordres/"]').first();
    await link.waitFor();
    orderUrl = `${BASE}${await link.getAttribute("href")}`;
  });

  await step("Contrôle : le Trésorier ne peut pas signer deux fois ni payer avant la 2e signature", async () => {
    const { page } = treasurer;
    await page.goto(orderUrl);
    assert.equal(await page.getByRole("button", { name: "Signer" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Décaisser" }).count(), 0);
  });

  await step("Président : appose la seconde signature, l'ordre est approuvé", async () => {
    const { page } = president;
    await page.goto(orderUrl, { waitUntil: "networkidle" });
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Signer" }).click();
    await page.getByText("Approuvé").first().waitFor();
  });

  await step("Trésorier : décaisse avec la référence de l'O.D., le dossier passe à « Versé »", async () => {
    const { page } = treasurer;
    await page.goto(orderUrl, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Décaisser" }).click();
    const dlg = page.locator("dialog[open]");
    await L(dlg, "Référence de l'O.D. du Principal").fill("OD-PRINC-2026-201");
    await dlg.getByRole("button", { name: "Enregistrer le décaissement" }).click();
    await page.locator("dd").getByText("Payé").waitFor();
    await page.goto(assistanceUrl);
    await page.getByText("Versé").first().waitFor();
  });

  await step("Journal d'audit : les opérations sensibles sont tracées", async () => {
    const { page } = admin;
    await page.goto(`${BASE}/espace/administration/audit?q=order`);
    for (const a of ["order.create", "order.sign", "order.pay"]) await page.getByText(a).first().waitFor();
    await page.goto(`${BASE}/espace/administration/audit?q=auth.login_failed`);
    await page.getByText("auth.login_failed").first().waitFor();
  });

  await step("Journal d'audit : intégrité de la chaîne de sceaux vérifiée", async () => {
    const { page } = admin;
    await page.goto(`${BASE}/espace/administration/audit`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Vérifier l'intégrité" }).click();
    await page.getByText("Journal intact").waitFor();
    await page.getByText("Dernier sceau", { exact: false }).waitFor();
  });

  await step("Sécurité : un membre ne peut pas ouvrir le reçu d'un autre membre", async () => {
    assert.ok(receiptUrl, "reçu non créé");
    const res = await member.page.goto(receiptUrl);
    assert.equal(res.status(), 404);
    const own = await treasurer.page.goto(receiptUrl);
    assert.equal(own.status(), 200);
  });

  await step("Sécurité : texte malveillant affiché comme du texte, jamais exécuté", async () => {
    const { page } = admin;
    const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
    await page.goto(`${BASE}/espace/membres?q=${encodeURIComponent(payload)}`, { waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => window.__xss), undefined);
    assert.equal(await page.locator("main img[src='x']").count(), 0);
  });

  await step("Sécurité : redirection après connexion limitée au site", async () => {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${BASE}/connexion?suite=${encodeURIComponent("//evil.example/espace")}`, { waitUntil: "networkidle" });
    await L(page, "Adresse e-mail").fill("controle@demo.apecov-ux.cm");
    await L(page, "Mot de passe").fill(DEMO);
    await Promise.all([page.waitForURL((u) => u.pathname !== "/connexion"), page.getByRole("button", { name: "Se connecter" }).click()]);
    assert.ok(page.url().startsWith(BASE), page.url());
    await ctx.close();
  });

  await step("Sécurité : verrouillage identique pour une adresse connue ou inconnue", async () => {
    const messages = [];
    for (const email of ["inconnu.e2e@exemple.cm", "commissaire@demo.apecov-ux.cm"]) {
      const { ctx, page } = await newPage(browser);
      await page.goto(`${BASE}/connexion`, { waitUntil: "networkidle" });
      let last = "";
      for (let i = 0; i < 5; i++) {
        await L(page, "Adresse e-mail").fill(email);
        await L(page, "Mot de passe").fill(`Mauvais-Essai-${i}-2026`);
        await Promise.all([
          page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/connexion")),
          page.getByRole("button", { name: "Se connecter" }).click(),
        ]);
        const alert = page.getByRole("alert").filter({ hasText: i < 4 ? /incorrect/ : /Trop d'échecs/ });
        await alert.first().waitFor();
        last = (await alert.first().innerText()).trim();
        if (i < 4) assert.ok(last.includes("incorrect"), last);
      }
      messages.push(last);
      await ctx.close();
    }
    assert.ok(messages[0].includes("Trop d'échecs pour cette adresse"), messages[0]);
    assert.equal(messages[0], messages[1]);
  });

  await step("Sécurité : en-têtes de protection, security.txt et page de signalement", async () => {
    const res = await member.page.request.get(`${BASE}/`);
    const h = res.headers();
    assert.ok(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/.test(h["content-security-policy"]), h["content-security-policy"]);
    assert.ok(h["content-security-policy"].includes("frame-ancestors 'none'"));
    assert.equal(h["x-frame-options"], "DENY");
    assert.equal(h["x-content-type-options"], "nosniff");
    assert.ok(h["strict-transport-security"].includes("max-age=63072000"));
    assert.equal(h["x-powered-by"], undefined);
    const reset = await member.page.request.get(`${BASE}/reinitialisation/jeton-invalide-de-test-0000000000`);
    assert.equal(reset.headers()["referrer-policy"], "no-referrer");
    assert.ok(reset.headers()["cache-control"].includes("no-store"));
    const txt = await member.page.request.get(`${BASE}/.well-known/security.txt`);
    assert.equal(txt.status(), 200);
    const body = await txt.text();
    assert.ok(body.includes("Contact: mailto:") && body.includes("Expires: ") && body.includes("/securite"), body);
    const page = await member.page.request.get(`${BASE}/securite`);
    assert.equal(page.status(), 200);
  });

  await step("Session : la déconnexion invalide l'accès", async () => {
    const { page } = member;
    await page.goto(`${BASE}/espace`, { waitUntil: "networkidle" });
    await page.locator("header").getByRole("button", { expanded: false }).last().click();
    await Promise.all([page.waitForURL("**/connexion?deconnecte=1"), page.getByRole("menuitem", { name: "Se déconnecter" }).click()]);
    await page.goto(`${BASE}/espace`);
    assert.ok(page.url().includes("/connexion"), page.url());
  });

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} scénarios réussis`);
  require("node:fs").writeFileSync(process.env.E2E_REPORT || "e2e-report.json", JSON.stringify(results, null, 2));
  process.exit(failed.length ? 1 : 0);
})();
