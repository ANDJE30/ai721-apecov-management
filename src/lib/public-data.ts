import "server-only";
import { and, asc, count, desc, eq, gte, isNotNull, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import { emiTeams, events, legalArticles, mandates, members, posts } from "@/db/schema";

export async function getLegal(doc: "STATUTS" | "REGLEMENT") {
  return db.select().from(legalArticles).where(eq(legalArticles.doc, doc)).orderBy(asc(legalArticles.sortOrder));
}

export async function getPublicPosts(limit = 20) {
  return db
    .select({ id: posts.id, slug: posts.slug, title: posts.title, excerpt: posts.excerpt, publishedAt: posts.publishedAt, pinned: posts.pinned })
    .from(posts)
    .where(and(eq(posts.isPublic, true), isNotNull(posts.publishedAt), lte(posts.publishedAt, new Date())))
    .orderBy(desc(posts.pinned), desc(posts.publishedAt))
    .limit(limit);
}

export async function getPublicPost(slug: string) {
  const [p] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.isPublic, true), isNotNull(posts.publishedAt), lte(posts.publishedAt, new Date())));
  return p ?? null;
}

export async function getUpcomingPublicEvents(limit = 4) {
  return db
    .select()
    .from(events)
    .where(and(eq(events.isPublic, true), gte(events.startsAt, new Date(Date.now() - 86400000))))
    .orderBy(asc(events.startsAt))
    .limit(limit);
}

const ORDER = ["PRESIDENT", "VICE_PRESIDENT", "SECRETAIRE_GENERAL", "SECRETAIRE_ADJOINT", "TRESORIER", "COMMISSAIRE_COMPTES", "COMMISSION_CONTROLE", "CONSEILLER", "DELEGUE", "CHARGE_MISSION"];

export async function getCurrentBureau() {
  const rows = await db
    .select({
      id: mandates.id,
      position: mandates.position,
      title: mandates.title,
      startDate: mandates.startDate,
      endDate: mandates.endDate,
      firstName: members.firstName,
      lastName: members.lastName,
      gender: members.gender,
    })
    .from(mandates)
    .innerJoin(members, eq(members.id, mandates.memberId))
    .where(eq(mandates.isActive, true));
  return rows.sort((a, b) => ORDER.indexOf(a.position) - ORDER.indexOf(b.position));
}

export async function getPublicStats() {
  const [[{ active }], [{ teams }]] = await Promise.all([
    db.select({ active: count() }).from(members).where(and(eq(members.status, "ACTIF"), ne(members.category, "SYMPATHISANT"))),
    db.select({ teams: count() }).from(emiTeams),
  ]);
  return { active, teams };
}
