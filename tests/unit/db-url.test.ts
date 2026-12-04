import { test } from "node:test";
import assert from "node:assert/strict";
import { databaseUrlProblem, describeDatabaseUrl, explainDatabaseError, isTransientDatabaseError, normalizeDatabaseUrl } from "../../src/db/url";

const NEON = "postgresql://neondb_owner:Secr3t@ep-calm-1234-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

test("DATABASE_URL : copier-coller Neon corrigé", () => {
  assert.equal(normalizeDatabaseUrl(NEON), NEON);
  assert.equal(normalizeDatabaseUrl(`  ${NEON}\n`), NEON);
  assert.equal(normalizeDatabaseUrl(`psql '${NEON}'`), NEON);
  assert.equal(normalizeDatabaseUrl(`"${NEON}"`), NEON);
  assert.equal(normalizeDatabaseUrl(`DATABASE_URL='${NEON}'`), NEON);
  assert.equal(normalizeDatabaseUrl(`export DATABASE_URL="${NEON}"`), NEON);
  assert.equal(normalizeDatabaseUrl("   "), undefined);
  assert.equal(normalizeDatabaseUrl(undefined), undefined);
});

test("DATABASE_URL : forme contrôlée, hôte affiché sans mot de passe", () => {
  assert.equal(databaseUrlProblem(NEON), null);
  assert.match(databaseUrlProblem("ep-calm-1234.neon.tech/neondb") ?? "", /postgresql:\/\//);
  const shown = describeDatabaseUrl(NEON);
  assert.equal(shown, "ep-calm-1234-pooler.eu-central-1.aws.neon.tech/neondb");
  assert.ok(!shown.includes("Secr3t"));
});

test("Erreurs de base expliquées sans fuite", () => {
  const auth = Object.assign(new Error("Failed query: CREATE SCHEMA"), {
    cause: Object.assign(new Error("password authentication failed for user 'neondb_owner'"), { code: "28P01" }),
  });
  assert.match(explainDatabaseError(auth), /mot de passe refusé/);
  const dns = Object.assign(new Error("Failed query"), { cause: Object.assign(new Error("getaddrinfo ENOTFOUND ep-x"), { code: "ENOTFOUND" }) });
  assert.match(explainDatabaseError(dns), /hôte introuvable/);
  const leak = new Error(`Failed query: insert into users values ($1)\nparams: $argon2id$v=19$abc, ${NEON}`);
  const msg = explainDatabaseError(leak);
  assert.ok(!msg.includes("argon2") && !msg.includes("Secr3t"), msg);
  assert.equal(isTransientDatabaseError(Object.assign(new Error("x"), { cause: { code: "ECONNRESET" } })), true);
  assert.equal(isTransientDatabaseError(auth), false);
});

test("Mise en service : seulement en production sans base, page sans script", async () => {
  const { setupMode, setupPageHtml } = await import("../../src/lib/setup-mode");
  assert.equal(setupMode({ NODE_ENV: "production", DATABASE_URL: "" }), true);
  assert.equal(setupMode({ NODE_ENV: "production", DATABASE_URL: NEON }), false);
  assert.equal(setupMode({ NODE_ENV: "development", DATABASE_URL: "" }), false);
  const html = setupPageHtml({ APP_SECRET: "" });
  assert.match(html, /DATABASE_URL/);
  assert.match(html, /APP_SECRET/);
  assert.ok(!/<script/i.test(html));
  assert.ok(!setupPageHtml({ APP_SECRET: "x".repeat(44) }).includes("<li><code>APP_SECRET"));
});
