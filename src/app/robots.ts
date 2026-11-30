import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = appUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/espace", "/connexion", "/api", "/verifier", "/reinitialisation", "/mot-de-passe-oublie"] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
