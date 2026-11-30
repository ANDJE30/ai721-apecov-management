import { test } from "node:test";
import assert from "node:assert/strict";
import { addBusinessHours, computeStanding, expectedPeriods, periodsBetween, separationPerMember, seniorityYears, trancheAmount } from "../../src/lib/business";
import { DEFAULT_SETTINGS } from "../../src/lib/settings-defaults";
import { numberToFrench } from "../../src/lib/words";
import { toCsv } from "../../src/lib/csv";

test("ancienneté en années révolues", () => {
  assert.equal(seniorityYears("2010-09-01", new Date("2026-08-31T12:00:00Z")), 15);
  assert.equal(seniorityYears("2010-09-01", new Date("2026-09-01T12:00:00Z")), 16);
});

test("périodes de cotisation", () => {
  assert.deepEqual(periodsBetween("2025-11", "2026-02"), ["2025-11", "2025-12", "2026-01", "2026-02"]);
  assert.equal(expectedPeriods({ joinDate: "2026-01-15", startPeriod: "2025-09", current: "2026-03" }).length, 3);
  assert.equal(expectedPeriods({ joinDate: "2020-01-15", startPeriod: "2025-09", current: "2026-03", leftDate: "2025-12-20" }).length, 4);
});

test("membre en règle : tolérance d'un mois et amendes", () => {
  const base = { status: "ACTIF", category: "ORDINAIRE", joinDate: "2020-01-01", monthlyAmount: 1000, startPeriod: "2026-01", graceMonths: 1, current: "2026-04", unpaidFinesAmount: 0 };
  const paid = new Set(["2026-01", "2026-02", "2026-03"]);
  assert.equal(computeStanding({ ...base, paidPeriods: paid }).inGoodStanding, true, "le mois courant impayé est toléré");
  assert.equal(computeStanding({ ...base, paidPeriods: new Set(["2026-01", "2026-02"]) }).inGoodStanding, false);
  assert.equal(computeStanding({ ...base, paidPeriods: paid, unpaidFinesAmount: 1500 }).inGoodStanding, false);
  assert.equal(computeStanding({ ...base, category: "HONNEUR", paidPeriods: new Set() }).inGoodStanding, true, "membre d'honneur non soumis");
});

test("délai de 48 heures ouvrables (week-end exclu)", () => {
  const friday = new Date("2026-11-27T10:00:00Z");
  assert.equal(addBusinessHours(friday, 48).toISOString(), "2026-12-01T10:00:00.000Z");
});

test("barème par tranche d'ancienneté", () => {
  const t = DEFAULT_SETTINGS.assistance.bareme.DECES_MEMBRE;
  assert.equal(trancheAmount(t, 3), 100000);
  assert.equal(trancheAmount(t, 25), 250000);
});

test("prime de bonne séparation (art. 14 RI)", () => {
  const { tranches, minYears } = DEFAULT_SETTINGS.separation;
  assert.equal(separationPerMember(tranches, minYears, 9), null);
  assert.equal(separationPerMember(tranches, minYears, 12), 2000);
  assert.equal(separationPerMember(tranches, minYears, 22), 3000);
});

test("montant en lettres", () => {
  assert.equal(numberToFrench(1500), "mille cinq cents");
  assert.equal(numberToFrench(80), "quatre-vingts");
  assert.equal(numberToFrench(71), "soixante et onze");
  assert.equal(numberToFrench(200000), "deux cent mille");
  assert.equal(numberToFrench(1250000), "un million deux cent cinquante mille");
});

test("CSV : neutralisation des formules", () => {
  const csv = toCsv(["a"], [["=1+1"], [-5]]);
  assert.ok(csv.includes("'=1+1"));
  assert.ok(csv.includes("-5"));
});

import { clientIp } from "../../src/lib/client-ip";
import { sslFor } from "../../src/db/ssl";
import { appUrl } from "../../src/lib/app-url";

test("adresse IP du client derrière le proxy Render", () => {
  process.env.CLIENT_IP_STRATEGY = "xff-last";
  const h = new Headers({ "x-forwarded-for": "6.6.6.6, 102.244.1.20" });
  assert.equal(clientIp(h), "102.244.1.20", "la valeur falsifiée en tête est ignorée");
  process.env.CLIENT_IP_STRATEGY = "x-real-ip";
  assert.equal(clientIp(new Headers({ "x-real-ip": "41.202.1.1" })), "41.202.1.1");
  delete process.env.CLIENT_IP_STRATEGY;
});

test("TLS selon l'hôte PostgreSQL", () => {
  assert.equal(sslFor("postgresql://u:p@localhost:5432/db"), false);
  assert.equal(sslFor("postgresql://u:p@dpg-abc123-a/apecov"), false, "réseau privé Render");
  assert.equal(sslFor("postgresql://u:p@ep-cool-1.eu-central-1.aws.neon.tech/db?sslmode=require"), "require");
});

test("URL publique : domaine, puis adresse Render", () => {
  delete process.env.APP_URL;
  process.env.RENDER_EXTERNAL_URL = "https://apecov-ux.onrender.com/";
  assert.equal(appUrl(), "https://apecov-ux.onrender.com");
  process.env.APP_URL = "https://apecov-ux.cm";
  assert.equal(appUrl(), "https://apecov-ux.cm");
  delete process.env.APP_URL;
  delete process.env.RENDER_EXTERNAL_URL;
});

import { deviceFromUa, isBot, normalizePath, referrerHost, visitorHash } from "../../src/lib/audience";
import { spamReason } from "../../src/lib/spam";

test("mesure d'audience : chemins, robots, appareils, provenance, empreinte quotidienne", () => {
  assert.equal(normalizePath("/statuts?x=1#a"), "/statuts");
  assert.equal(normalizePath("/espace/membres"), null, "l'espace membre n'est jamais mesuré");
  assert.equal(normalizePath("//evil.example"), null);
  assert.equal(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
  assert.equal(deviceFromUa("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148"), "MOBILE");
  assert.equal(deviceFromUa("Mozilla/5.0 (Linux; Android 14; SM-T220) AppleWebKit/537.36"), "TABLETTE");
  assert.equal(referrerHost("https://www.google.cm/search?q=apecov", "apecov-ux.cm"), "google.cm");
  assert.equal(referrerHost("https://apecov-ux.cm/statuts", "apecov-ux.cm"), null);
  const a = visitorHash("102.244.1.20", "UA", "2026-12-01", "s");
  assert.notEqual(a, visitorHash("102.244.1.20", "UA", "2026-12-02", "s"), "l'empreinte change chaque jour");
  assert.equal(a.length, 64);
});

test("anti-spam des formulaires publics", () => {
  assert.equal(spamReason({ name: "Jeanne", message: "Bonjour, je souhaite adhérer." }), null);
  assert.equal(spamReason({ message: "https://a.x https://b.x https://c.x" }), "trop de liens");
  assert.equal(spamReason({ message: '<a href="x">promo</a>' }), "balisage interdit");
  assert.equal(spamReason({ name: "http://spam.example", message: "ok" }), "nom invalide");
});
