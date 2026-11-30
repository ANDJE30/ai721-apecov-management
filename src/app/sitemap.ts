import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL ?? "https://apecov-ux.cm";
  return ["", "/a-propos", "/statuts", "/reglement-interieur", "/actualites", "/adhesion", "/contact", "/confidentialite"].map(
    (p) => ({ url: `${base}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : 0.7 }),
  );
}
