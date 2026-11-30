"use server";

import { and, eq, gt, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { contactMessages, membershipRequests } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { rateLimit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { notifyRoles } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { spamReason } from "@/lib/spam";

/** Anti-robots : champ piège invisible + délai minimal de remplissage. */
async function guard(form: FormData, key: string) {
  if (String(form.get("website") ?? "").length > 0) throw new UserError("Envoi refusé.");
  const startedAt = Number(form.get("t") ?? 0);
  if (!startedAt || Date.now() - startedAt < 3000) throw new UserError("Envoi trop rapide : relisez votre message puis renvoyez-le.");
  const { ip } = await requestMeta();
  if (!(await rateLimit(`${key}:${ip}`, 5, 60 * 60))) throw new UserError("Trop d'envois depuis votre connexion. Réessayez dans une heure.");
}

const adhesionSchema = z.object({
  type: z.enum(["ADHESION", "READMISSION"]),
  firstName: zs.text(100),
  lastName: zs.text(100),
  phone: zs.phone(),
  email: zs.optEmail(),
  collegeFunction: zs.text(120),
  category: z.enum(["ORDINAIRE", "SYMPATHISANT"]),
  message: zs.optText(1500),
  consent: z.literal("on", { message: "Votre accord est nécessaire pour traiter la demande." }),
});

export async function submitMembershipAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(adhesionSchema, form, async (d) => {
    await guard(form, "adhesion");
    const spam = spamReason({ firstName: d.firstName, lastName: d.lastName, collegeFunction: d.collegeFunction, message: d.message });
    if (spam) {
      await audit(null, "public.spam_blocked", "membership_request", null, { reason: spam });
      throw new UserError("Votre demande n'a pas pu être envoyée. Retirez les liens ou le texte promotionnel puis réessayez.");
    }
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const [dup] = await db
      .select({ id: membershipRequests.id })
      .from(membershipRequests)
      .where(and(eq(membershipRequests.phone, d.phone), eq(membershipRequests.status, "EN_ATTENTE"), gt(membershipRequests.createdAt, since)));
    if (dup) return { ok: true, message: "Votre demande est déjà enregistrée : le Bureau exécutif vous contactera." };
    const [row] = await db
      .insert(membershipRequests)
      .values({
        type: d.type,
        firstName: d.firstName,
        lastName: d.lastName.toUpperCase(),
        phone: d.phone,
        email: d.email,
        collegeFunction: d.collegeFunction,
        category: d.category,
        message: d.message,
      })
      .returning({ id: membershipRequests.id });
    await notifyRoles(["SECRETAIRE_GENERAL", "SECRETAIRE_ADJOINT", "PRESIDENT"], "Nouvelle demande d'adhésion", `${d.firstName} ${d.lastName}`, "/espace/communication?onglet=demandes");
    await audit(null, "public.membership_request", "membership_request", row.id);
    return { ok: true, message: "Demande enregistrée. Le Bureau exécutif vous contactera par téléphone." };
  });
}

const contactSchema = z.object({
  name: zs.text(150),
  email: zs.optEmail(),
  phone: zs.optPhone(),
  subject: zs.text(190),
  message: zs.text(3000, 10),
});

export async function submitContactAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(contactSchema, form, async (d) => {
    await guard(form, "contact");
    if (!d.email && !d.phone) return { ok: false, message: "Indiquez un e-mail ou un téléphone pour qu'on puisse vous répondre.", errors: { email: ["E-mail ou téléphone requis."] } };
    const spam = spamReason({ name: d.name, subject: d.subject, message: d.message });
    if (spam) {
      await audit(null, "public.spam_blocked", "contact_message", null, { reason: spam });
      throw new UserError("Votre message n'a pas pu être envoyé. Retirez les liens ou le texte promotionnel puis réessayez.");
    }
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const sameSender = [d.email ? eq(contactMessages.email, d.email) : undefined, d.phone ? eq(contactMessages.phone, d.phone) : undefined].filter(Boolean);
    const [dup] = await db
      .select({ id: contactMessages.id })
      .from(contactMessages)
      .where(and(or(...sameSender), eq(contactMessages.subject, d.subject), gt(contactMessages.createdAt, since)));
    if (dup) return { ok: true, message: "Ce message a déjà été reçu ; le Secrétariat vous répondra." };
    await db.insert(contactMessages).values(d);
    await notifyRoles(["SECRETAIRE_GENERAL", "SECRETAIRE_ADJOINT"], "Nouveau message de contact", d.subject, "/espace/communication?onglet=messages");
    return { ok: true, message: "Message envoyé. Merci, le Secrétariat vous répondra." };
  });
}
