"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { contactMessages, events, members, membershipRequests, posts } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { slugify } from "@/lib/business";
import { randomToken } from "@/lib/crypto";
import { todayIso } from "@/lib/format";

const postSchema = z.object({
  id: zs.optUuid(),
  title: zs.text(190, 5),
  excerpt: zs.optText(400),
  body: zs.text(20000, 10),
  isPublic: zs.bool(),
  pinned: zs.bool(),
  publish: zs.bool(),
});

export async function savePostAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(postSchema, form, async ({ id, publish, ...d }) => {
    const user = await assertPermission("content:write");
    if (id) {
      const [p] = await db.select().from(posts).where(eq(posts.id, id));
      if (!p) throw new UserError("Article introuvable.");
      await db.update(posts).set({ ...d, publishedAt: publish ? (p.publishedAt ?? new Date()) : null }).where(eq(posts.id, id));
    } else {
      let slug = slugify(d.title) || "actualite";
      const [dup] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug));
      if (dup) slug = `${slug}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "")}`;
      await db.insert(posts).values({ ...d, slug, publishedAt: publish ? new Date() : null, authorId: user.id });
    }
    await audit(user, id ? "post.update" : "post.create", "post", id ?? null, { title: d.title, publish });
    revalidatePath("/espace/communication");
    revalidatePath("/actualites");
    revalidatePath("/");
    return { ok: true, message: publish ? "Article publié." : "Brouillon enregistré." };
  });
}

export async function deletePostAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("content:write");
    await db.delete(posts).where(eq(posts.id, id));
    await audit(user, "post.delete", "post", id);
    revalidatePath("/espace/communication");
    revalidatePath("/actualites");
    return { ok: true };
  });
}

export async function saveEventAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(
    z.object({ title: zs.text(190), startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Date et heure requises."), location: zs.optText(190), description: zs.optText(1000), isPublic: zs.bool() }),
    form,
    async (d) => {
      const user = await assertPermission("content:write");
      await db.insert(events).values({ ...d, startsAt: new Date(`${d.startsAt}:00+01:00`) });
      await audit(user, "event.create", "event", null, { title: d.title });
      revalidatePath("/espace/communication");
      revalidatePath("/");
      return { ok: true, message: "Événement ajouté à l'agenda." };
    },
  );
}

export async function deleteEventAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("content:write");
    await db.delete(events).where(eq(events.id, id));
    await audit(user, "event.delete", "event", id);
    revalidatePath("/espace/communication");
    return { ok: true };
  });
}

/** Acceptation d'une demande : création de la fiche membre (matricule et carte générés). */
export async function processRequestAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), decision: z.enum(["ACCEPTEE", "REFUSEE"]) }), form, async ({ id, decision }) => {
    const user = await assertPermission("requests:process");
    const [r] = await db.select().from(membershipRequests).where(eq(membershipRequests.id, id));
    if (!r || r.status !== "EN_ATTENTE") throw new UserError("Demande déjà traitée.");
    let memberId: string | null = null;
    if (decision === "ACCEPTEE") {
      const [row] = await db.select({ max: sql<number>`coalesce(max(nullif(regexp_replace(${members.matricule}, '\\D', '', 'g'), '')::int), 0)` }).from(members);
      const [m] = await db
        .insert(members)
        .values({
          matricule: `APC-${String(Number(row.max) + 1).padStart(4, "0")}`,
          firstName: r.firstName,
          lastName: r.lastName.toUpperCase(),
          phone: r.phone,
          email: r.email,
          collegeFunction: r.collegeFunction,
          category: r.category,
          joinDate: todayIso(),
          cardToken: randomToken(24),
        })
        .returning({ id: members.id });
      memberId = m.id;
    }
    await db.update(membershipRequests).set({ status: decision, processedById: user.id, processedAt: new Date() }).where(eq(membershipRequests.id, id));
    await audit(user, "membership_request.process", "membership_request", id, { decision, memberId });
    revalidatePath("/espace/communication");
    return { ok: true, message: decision === "ACCEPTEE" ? "Membre inscrit : complétez sa fiche et créez son compte d'accès." : "Demande refusée." };
  });
}

export async function markMessageReadAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    await assertPermission("requests:process");
    await db.update(contactMessages).set({ isRead: true }).where(eq(contactMessages.id, id));
    revalidatePath("/espace/communication");
    return { ok: true };
  });
}
