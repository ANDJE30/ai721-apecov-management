import { NextResponse, type NextRequest } from "next/server";
import { redirectHost } from "@/lib/security-policy";
import { setupMode, setupPageHtml } from "@/lib/setup-mode";

const SESSION_COOKIES = ["__Host-apecov_session", "apecov_session"];
/** Pages jamais mises en cache ni indexées (données personnelles, jetons dans l'adresse). */
const PRIVATE_PREFIXES = ["/espace", "/connexion", "/mot-de-passe-oublie", "/reinitialisation", "/verifier"];

/**
 * 1. Content-Security-Policy stricte avec nonce unique par requête.
 * 2. Redirection optimiste vers /connexion si l'espace privé est demandé sans cookie de session
 *    (la vérification réelle de la session est faite côté serveur par la couche d'accès aux données).
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);

  // HTTPS forcé : toute requête arrivée en HTTP au proxy de l'hébergeur est redirigée,
  // vers un hôte reconnu seulement (un en-tête Host forgé ne peut pas détourner la redirection).
  if (process.env.NODE_ENV === "production" && !local && request.headers.get("x-forwarded-proto") === "http") {
    return NextResponse.redirect(`https://${redirectHost(host, process.env)}${pathname}${search}`, 308);
  }
  // Mise en service : sans base de données, toute page explique ce qui manque (le contrôle de santé, hors proxy, reste à 200).
  if (setupMode()) {
    return new NextResponse(setupPageHtml(), {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "600",
        "X-Robots-Tag": "noindex",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      },
    });
  }
  // Domaine canonique (CANONICAL_HOST=apecov-ux.cm) : www et l'adresse *.onrender.com y renvoient.
  const canonical = process.env.CANONICAL_HOST?.toLowerCase();
  if (canonical && host && !local && host !== canonical) {
    return NextResponse.redirect(`https://${canonical}${pathname}${search}`, 308);
  }
  const hasSession = SESSION_COOKIES.some((c) => request.cookies.has(c));

  if (pathname.startsWith("/espace") && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = `?suite=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  // Derrière le proxy de Render, l'application reçoit du HTTP : le protocole d'origine est dans X-Forwarded-Proto.
  const isHttps = request.headers.get("x-forwarded-proto") === "https" || request.nextUrl.protocol === "https:";
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "report-uri /api/securite/csp",
    ...(isHttps ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  if (PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  // Le jeton de réinitialisation est dans l'adresse : il ne doit jamais partir dans un en-tête Referer.
  if (pathname.startsWith("/reinitialisation") || pathname.startsWith("/verifier")) {
    response.headers.set("Referrer-Policy", "no-referrer");
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|brand/|manifest.webmanifest|robots.txt|sitemap.xml|sw.js|\\.well-known).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
