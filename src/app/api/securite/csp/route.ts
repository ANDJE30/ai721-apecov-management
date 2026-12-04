/**
 * Réception des rapports de violation de la politique de sécurité du contenu (CSP).
 * Les rapports sont seulement journalisés dans la console de l'hébergeur, avec un plafond par minute.
 */
let windowStart = 0;
let count = 0;

export async function POST(request: Request) {
  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    count = 0;
  }
  count += 1;
  if (count <= 20) {
    const text = (await request.text().catch(() => "")).slice(0, 2000);
    try {
      const report = JSON.parse(text)?.["csp-report"] ?? {};
      console.warn("[csp]", String(report["violated-directive"] ?? "?").slice(0, 80), String(report["blocked-uri"] ?? "?").slice(0, 200), String(report["document-uri"] ?? "?").slice(0, 200));
    } catch {
      console.warn("[csp] rapport illisible");
    }
  }
  return new Response(null, { status: 204 });
}
