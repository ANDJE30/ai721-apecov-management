import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_URL ?? "https://apecov-ux.cm";
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/espace", "/connexion", "/api", "/verifier"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
