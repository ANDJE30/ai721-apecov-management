/**
 * Adresse IP du client, utilisée pour la limitation de débit et le journal d'audit.
 *
 * Le proxy de Render ajoute l'adresse réelle du client à la FIN de X-Forwarded-For sans
 * effacer une valeur fournie par le client : la première entrée peut donc être falsifiée.
 * Stratégies (variable CLIENT_IP_STRATEGY) :
 *  - "xff-last"   : dernière entrée de X-Forwarded-For (Render, défaut quand RENDER est défini) ;
 *  - "x-real-ip"  : en-tête X-Real-IP posé par la plateforme (Vercel) ;
 *  - "xff-first"  : première entrée (uniquement derrière un proxy qui réécrit l'en-tête).
 * TRUSTED_PROXY_HOPS (1 par défaut) indique combien d'entrées les proxys de confiance ajoutent.
 */
export function clientIp(h: Headers): string {
  const strategy = process.env.CLIENT_IP_STRATEGY ?? (process.env.RENDER ? "xff-last" : "x-real-ip");
  const xff = (h.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  let ip: string | undefined;
  if (strategy === "xff-last") {
    const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? 1) || 1);
    ip = xff[xff.length - hops] ?? xff[xff.length - 1];
  } else if (strategy === "xff-first") {
    ip = xff[0];
  } else {
    ip = h.get("x-real-ip") ?? xff[0];
  }
  return (ip ?? "0.0.0.0").slice(0, 64);
}
