/**
 * Double authentification dans les scripts de test : enrôlement imposé et code TOTP neuf à chaque connexion
 * (le serveur refuse un code déjà utilisé).
 */
const OTPAuth = require("otpauth");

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

async function enroll(page, email) {
  await page.getByRole("button", { name: "Configurer la double authentification" }).click();
  const key = page.locator("p", { hasText: "Clé manuelle" }).locator("code");
  await key.waitFor();
  secrets[email] = (await key.innerText()).trim();
  await page.getByLabel(/^Code à 6 chiffres/).fill(await totpCode(email));
  await page.getByRole("button", { name: "Activer" }).click();
  await page.getByText("Double authentification activée").waitFor();
}

async function login(page, base, email, password) {
  await page.goto(`${base}/connexion`, { waitUntil: "networkidle" });
  await page.getByLabel(/^Adresse e-mail/).fill(email);
  await page.getByLabel(/^Mot de passe\s*\*?$/).fill(password);
  await Promise.all([page.waitForURL((u) => u.pathname !== "/connexion"), page.getByRole("button", { name: "Se connecter" }).click()]);
  if (page.url().includes("/connexion/verification")) {
    await page.getByLabel(/^Code de vérification/).fill(await totpCode(email));
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/connexion")), page.getByRole("button", { name: "Valider" }).click()]);
  }
  await page.reload({ waitUntil: "networkidle" });
  if (page.url().includes("double=obligatoire")) await enroll(page, email);
}

module.exports = { login, enroll, totpCode, secrets };
