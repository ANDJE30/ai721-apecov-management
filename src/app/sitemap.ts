import type { MetadataRoute } from "next";
import { and, desc, eq, isNotNull, lte, max } from "drizzle-orm";
import { appUrl } from "@/lib/app-url";
import { db } from "@/db";
import { legalArticles, posts } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const [news, [legal]] = await Promise.all([
    db
      .select({ slug: posts.slug, updatedAt: posts.updatedAt })
      .from(posts)
      .where(and(eq(posts.isPublic, true), isNotNull(posts.publishedAt), lte(posts.publishedAt, new Date())))
      .orderBy(desc(posts.publishedAt))
      .limit(500),
    db.select({ last: max(legalArticles.updatedAt) }).from(legalArticles),
  ]);
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/a-propos`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/statuts`, changeFrequency: "yearly", priority: 0.8, lastModified: legal?.last ?? undefined },
    { url: `${base}/reglement-interieur`, changeFrequency: "yearly", priority: 0.8, lastModified: legal?.last ?? undefined },
    { url: `${base}/actualites`, changeFrequency: "weekly", priority: 0.7, lastModified: news[0]?.updatedAt },
    { url: `${base}/adhesion`, changeFrequency: "yearly", priority: 0.7 },
    { url: `${base}/contact`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/confidentialite`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/conditions-generales`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/securite`, changeFrequency: "yearly", priority: 0.3 },
  ];
  return [...pages, ...news.map((n) => ({ url: `${base}/actualites/${n.slug}`, lastModified: n.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 }))];
}
