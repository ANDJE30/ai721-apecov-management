import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl();
  return ["", "/a-propos", "/statuts", "/reglement-interieur", "/actualites", "/adhesion", "/contact", "/confidentialite"].map(
    (p) => ({ url: `${base}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : 0.7 }),
  );
}
