import { appUrl } from "@/lib/app-url";
import { getSettings } from "@/lib/settings";

/** Fichier security.txt (RFC 9116) : où signaler une faille. */
export async function GET() {
  const s = await getSettings();
  const base = appUrl();
  const expires = new Date(Date.now() + 180 * 24 * 3600 * 1000);
  expires.setUTCHours(0, 0, 0, 0);
  const body = [
    `Contact: mailto:${s.association.email}`,
    `Expires: ${expires.toISOString()}`,
    "Preferred-Languages: fr, en",
    `Canonical: ${base}/.well-known/security.txt`,
    `Policy: ${base}/securite`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
