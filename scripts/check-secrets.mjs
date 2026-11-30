/**
 * Vérifie qu'aucun secret ne se trouve dans les fichiers envoyés aux navigateurs (.next/static).
 * Échoue (code 1) si une valeur de variable sensible ou un motif de secret y apparaît.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = ".next/static";
const SENSITIVE_ENV = ["APP_SECRET", "DATABASE_URL", "SEED_ADMIN_PASSWORD", "RENDER_API_KEY", "NEON_API_KEY"];
const PATTERNS = [
  /postgres(ql)?:\/\/[^\s"'`]+:[^\s"'`]+@/i, // URL de base avec mot de passe
  /-----BEGIN (RSA |EC )?PRIVATE KEY-----/,
  /\b(APP_SECRET|DATABASE_URL|SEED_ADMIN_PASSWORD)\b/,
  /\brnd_[A-Za-z0-9]{20,}\b/, // clé API Render
];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(js|css|html|json|map|txt)$/.test(name)) yield p;
  }
}

let files = 0;
const findings = [];
const values = SENSITIVE_ENV.map((k) => [k, process.env[k]]).filter(([, v]) => v && v.length >= 8);
try {
  for (const file of walk(ROOT)) {
    files++;
    const text = readFileSync(file, "utf8");
    for (const re of PATTERNS) if (re.test(text)) findings.push(`${file} : motif ${re}`);
    for (const [k, v] of values) if (text.includes(v)) findings.push(`${file} : valeur de ${k}`);
  }
} catch (e) {
  console.error(`[secrets] Lecture impossible de ${ROOT} : lancer d'abord next build.`, e.message);
  process.exit(1);
}
const publicVars = Object.keys(process.env).filter((k) => k.startsWith("NEXT_PUBLIC_") && /SECRET|KEY|TOKEN|PASSWORD|DATABASE/i.test(k));
for (const k of publicVars) findings.push(`variable publique suspecte : ${k}`);

if (findings.length) {
  console.error(`[secrets] ${findings.length} fuite(s) potentielle(s) :\n- ${findings.join("\n- ")}`);
  process.exit(1);
}
console.log(`[secrets] ${files} fichiers client vérifiés : aucun secret exposé.`);
