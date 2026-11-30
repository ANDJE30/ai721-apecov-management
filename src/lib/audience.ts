/** Outils de la mesure d'audience (sans cookie traceur, sans adresse IP stockée). */
import { createHash } from "node:crypto";

export type Device = "MOBILE" | "TABLETTE" | "ORDINATEUR";

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch/i;

export function isBot(ua: string): boolean {
  return !ua || BOT.test(ua);
}

export function deviceFromUa(ua: string): Device {
  if (/iPad|Tablet|Nexus (7|9|10)|SM-T|Kindle|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "TABLETTE";
  if (/Mobi|iPhone|Android|Opera Mini|IEMobile/i.test(ua)) return "MOBILE";
  return "ORDINATEUR";
}

/** Domaine d'origine de la visite ; vide pour une visite directe ou interne. */
export function referrerHost(referrer: string | null | undefined, ownHost: string): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
    if (!host || host === ownHost.replace(/^www\./, "").toLowerCase()) return null;
    return host.slice(0, 190);
  } catch {
    return null;
  }
}

/** Chemin public normalisé, ou null si la page ne doit pas être mesurée. */
export function normalizePath(path: unknown): string | null {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return null;
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (/^\/(espace|api|connexion|reinitialisation|mot-de-passe-oublie|verifier|_next)(\/|$)/.test(clean)) return null;
  if (clean.length > 300 || /[^\w\-/.~%]/.test(clean)) return null;
  return clean;
}

/** Empreinte quotidienne : change chaque jour, ne permet ni de retrouver l'IP ni de suivre un visiteur. */
export function visitorHash(ip: string, ua: string, day: string, secret: string): string {
  return createHash("sha256").update(`${secret}|${day}|${ip}|${ua}`).digest("hex");
}
