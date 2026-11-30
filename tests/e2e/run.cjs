/**
 * Tests de bout en bout (Playwright) sur une base fraîchement initialisée avec SEED_DEMO=true.
 * Usage : BASE_URL=http://localhost:3100 node tests/e2e/run.cjs
 */
const { chromium, devices } = require("playwright");
const assert = require("node:assert/strict");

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

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, ...opts });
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

async function login(page, email, password) {
  await page.goto(`${BASE}/connexion`, { waitUntil: "networkidle" });
  await L(page, "Adresse e-mail").fill(email);
  await L(page, "Mot de passe").fill(password);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 15000 }), page.getByRole("button", { name: "Se connecter" }).click()]);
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
    await page.getByText("Mot de passe trop faible.").waitFor();
    await L(page, "Nouveau mot de passe").fill("Vogt-Ora-Labora-2026!");
    await L(page, "Confirmation").fill("Vogt-Ora-Labora-2026!");
    await Promise.all([page.waitForURL("**/espace/securite?mdp=1"), page.getByRole("button", { name: "Changer le mot de passe" }).click()]);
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
      "/espace/administration/parametres", "/espace/administration/audit", "/espace/notifications", "/espace/securite",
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
