import { test } from "node:test";
import assert from "node:assert/strict";
import { GENESIS, sealEntry, verifyChain, type ChainRow } from "../../src/lib/audit-chain";
import { activeContentReason, contentDisposition, redirectHost, trustedHosts, twoFactorRequired } from "../../src/lib/security-policy";

const KEY = Buffer.alloc(32, 7);

function chain(n: number): ChainRow[] {
  const rows: ChainRow[] = [];
  let prev = GENESIS;
  for (let i = 1; i <= n; i++) {
    const e = { userId: null, userLabel: "test", action: `a.${i}`, entity: "x", entityId: null, details: { b: 2, a: i }, ipAddress: "127.0.0.1", createdAt: new Date(Date.UTC(2026, 11, 4, 8, i)) };
    const chainHash = sealEntry(KEY, prev, e);
    rows.push({ ...e, seq: i, prevHash: prev, chainHash });
    prev = chainHash;
  }
  return rows;
}

test("journal scellé : chaîne intacte", () => {
  const r = verifyChain(KEY, chain(5));
  assert.equal(r.sealed, 5);
  assert.equal(r.brokenAt, null);
});

test("journal scellé : l'ordre des clés JSON ne change pas le sceau", () => {
  const rows = chain(2);
  rows[1] = { ...rows[1], details: { a: 2, b: 2 } };
  assert.equal(verifyChain(KEY, rows).brokenAt, null);
});

test("journal scellé : modification, suppression et mauvaise clé détectées", () => {
  const edited = chain(4);
  edited[2] = { ...edited[2], action: "a.falsifie" };
  assert.equal(verifyChain(KEY, edited).brokenAt?.seq, 3);
  assert.equal(verifyChain(KEY, edited).reason, "Contenu de l'entrée modifié");

  const removed = chain(4);
  removed.splice(1, 1);
  assert.equal(verifyChain(KEY, removed).brokenAt?.seq, 3);
  assert.equal(verifyChain(KEY, removed).reason, "Entrée précédente supprimée ou modifiée");

  assert.notEqual(verifyChain(Buffer.alloc(32, 9), chain(2)).brokenAt, null);
});

test("journal scellé : anciennes entrées non scellées ignorées", () => {
  const rows = chain(2);
  const old: ChainRow = { ...rows[0], seq: 0, prevHash: null, chainHash: null };
  const r = verifyChain(KEY, [old, ...rows]);
  assert.equal(r.unsealed, 1);
  assert.equal(r.sealed, 2);
  assert.equal(r.brokenAt, null);
});

test("double authentification obligatoire selon la politique", () => {
  assert.equal(twoFactorRequired("SUPER_ADMIN", "ADMIN"), true);
  assert.equal(twoFactorRequired("TRESORIER", "ADMIN"), false);
  assert.equal(twoFactorRequired("TRESORIER", undefined), true);
  assert.equal(twoFactorRequired("SECRETAIRE_GENERAL", "SIGNATAIRES"), false);
  assert.equal(twoFactorRequired("SECRETAIRE_GENERAL", "BUREAU"), true);
  assert.equal(twoFactorRequired("MEMBRE", "BUREAU"), false);
});

test("Content-Disposition : pas d'injection d'en-tête, nom UTF-8 conservé", () => {
  const h = contentDisposition("attachment", 'reçu "x";\r\nSet-Cookie: a=b.pdf');
  assert.ok(!/[\r\n]/.test(h));
  assert.ok(h.startsWith('attachment; filename="'));
  assert.ok(h.includes("filename*=UTF-8''re%C3%A7u"));
  assert.equal((h.match(/"/g) ?? []).length, 2);
});

test("pièces jointes : contenu actif refusé", () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  assert.notEqual(activeContentReason("application/pdf", enc("%PDF-1.7\n1 0 obj << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>")), null);
  assert.notEqual(activeContentReason("application/pdf", enc("%PDF-1.7 /Launch /F (cmd.exe)")), null);
  assert.equal(activeContentReason("application/pdf", enc("%PDF-1.7\n1 0 obj << /Type /Page /Font /JSans >>")), null);
  const docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  assert.notEqual(activeContentReason(docx, enc("PK....word/vbaProject.bin")), null);
  assert.equal(activeContentReason(docx, enc("PK....word/document.xml")), null);
});

test("redirections : hôte inconnu remplacé par l'hôte public", () => {
  const env = { RENDER_EXTERNAL_URL: "https://apecov-ux.onrender.com" };
  assert.ok(trustedHosts(env).includes("apecov-ux.onrender.com"));
  assert.equal(redirectHost("apecov-ux.onrender.com", env), "apecov-ux.onrender.com");
  assert.equal(redirectHost("evil.example", env), "apecov-ux.onrender.com");
  assert.equal(redirectHost("evil.example", { CANONICAL_HOST: "apecov-ux.cm" }), "apecov-ux.cm");
});
