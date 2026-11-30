"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, inArray, like } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assistanceRequests, attachments, campaigns, delegationMembers, delegations, members, orderSignatures, paymentOrders, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission, assertUser, hasPermission } from "@/lib/auth/dal";
import { ORDER_SIGNER_ROLES } from "@/lib/auth/permissions";
import { audit } from "@/lib/audit";
import { addBusinessHours, proposedAssistance, seniorityYears, separationPerMember } from "@/lib/business";
import { checkUpload } from "@/lib/files";
import { notifyRoles, notifyUsers } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { ASSISTANCE_TYPE_LABELS, todayIso } from "@/lib/format";

const TYPES = ["DECES_MEMBRE", "DECES_CONJOINT", "DECES_ENFANT", "DECES_PARENT", "NAISSANCE", "MARIAGE", "ORDINATION", "MALADIE", "AUTRE"] as const;

async function nextReference(prefix: "ASS" | "OP") {
  const year = new Date().getFullYear();
  const table = prefix === "ASS" ? assistanceRequests : paymentOrders;
  const col = prefix === "ASS" ? assistanceRequests.reference : paymentOrders.number;
  const [{ n }] = await db.select({ n: count() }).from(table).where(like(col, `${prefix}-${year}-%`));
  return `${prefix}-${year}-${String(n + 1).padStart(4, "0")}`;
}

const createSchema = z
  .object({
    memberId: zs.optUuid(),
    type: z.enum(TYPES),
    concernedPerson: zs.optText(190),
    eventDate: zs.date(),
    location: zs.optText(190),
    outsideYaounde: zs.bool(),
    description: zs.optText(3000),
  })
  .refine((d) => d.eventDate <= todayIso() || ["MARIAGE", "ORDINATION"].includes(d.type), { path: ["eventDate"], message: "Date future possible seulement pour un mariage ou une ordination." });

export async function createAssistanceAction(_p: ActionState, form: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(createSchema, form, async (d) => {
    const user = await assertUser();
    const canProcess = hasPermission(user, "assistance:process");
    const memberId = canProcess && d.memberId ? d.memberId : user.memberId;
    if (!memberId) throw new UserError("Sélectionnez le membre concerné.");
    const [m] = await db.select().from(members).where(eq(members.id, memberId));
    if (!m) throw new UserError("Membre introuvable.");
    const files = [];
    for (const key of ["piece", "demande"]) {
      const f = await checkUpload(form.get(key) as File | null);
      if (typeof f === "string") return { ok: false, message: f, errors: { [key]: [f] } };
      if (f) files.push(f);
    }
    const s = await getSettings();
    const years = seniorityYears(m.joinDate);
    const now = new Date();
    for (let attempt = 0; attempt < 3 && !id; attempt++) {
      try {
        const [row] = await db
          .insert(assistanceRequests)
          .values({
            reference: await nextReference("ASS"),
            memberId,
            type: d.type,
            concernedPerson: d.concernedPerson,
            eventDate: d.eventDate,
            location: d.location,
            outsideYaounde: d.outsideYaounde,
            description: d.description,
            submittedAt: now,
            dueAt: addBusinessHours(now, s.assistance.slaBusinessHours),
            seniorityYears: years,
            amountProposed: proposedAssistance(s.assistance.bareme, d.type, years),
            createdById: user.id,
          })
          .returning({ id: assistanceRequests.id, reference: assistanceRequests.reference });
        id = row.id;
        if (files.length) await db.insert(attachments).values(files.map((f) => ({ ...f, ownerType: "assistance", ownerId: row.id, uploadedById: user.id })));
        await notifyRoles(["PRESIDENT", "VICE_PRESIDENT"], `Dossier d'assistance ${row.reference}`, `${m.firstName} ${m.lastName} · ${ASSISTANCE_TYPE_LABELS[d.type]} · réponse due sous ${s.assistance.slaBusinessHours} h ouvrables`, `/espace/assistances/${row.id}`);
        await audit(user, "assistance.create", "assistance", row.id, { type: d.type, memberId });
      } catch (e) {
        if (attempt === 2) throw e;
      }
    }
    return { ok: true };
  });
  if (res?.ok && id) redirect(`/espace/assistances/${id}?depose=1`);
  return res;
}

export async function studyAssistanceAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("assistance:process");
    await db.update(assistanceRequests).set({ status: "EN_ETUDE" }).where(and(eq(assistanceRequests.id, id), eq(assistanceRequests.status, "SOUMIS")));
    await audit(user, "assistance.study", "assistance", id);
    revalidatePath(`/espace/assistances/${id}`);
    return { ok: true };
  });
}

const decideSchema = z.object({
  id: zs.uuid(),
  decision: z.enum(["APPROUVE", "REJETE"]),
  amountApproved: zs.optAmount(),
  decisionNote: zs.optText(500),
});

export async function decideAssistanceAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(decideSchema, form, async (d) => {
    const user = await assertPermission("assistance:process");
    const [a] = await db.select().from(assistanceRequests).where(eq(assistanceRequests.id, d.id));
    if (!a || !["SOUMIS", "EN_ETUDE"].includes(a.status)) throw new UserError("Ce dossier a déjà été tranché.");
    if (d.decision === "REJETE" && !d.decisionNote) return { ok: false, message: "Motivez le rejet.", errors: { decisionNote: ["Motif obligatoire en cas de rejet."] } };
    await db
      .update(assistanceRequests)
      .set({ status: d.decision, amountApproved: d.decision === "APPROUVE" ? (d.amountApproved ?? a.amountProposed ?? 0) : null, decisionNote: d.decisionNote, decidedAt: new Date(), decidedById: user.id })
      .where(eq(assistanceRequests.id, d.id));
    const owners = await db.select({ id: users.id }).from(users).where(eq(users.memberId, a.memberId));
    await notifyUsers(owners.map((o) => o.id), d.decision === "APPROUVE" ? "Assistance accordée" : "Assistance non accordée", d.decisionNote ?? `Dossier ${a.reference}`, `/espace/assistances/${a.id}`);
    if (d.decision === "APPROUVE") await notifyRoles(["TRESORIER"], `Assistance ${a.reference} approuvée`, "Préparer l'ordre de paiement.", `/espace/assistances/${a.id}`);
    await audit(user, `assistance.${d.decision === "APPROUVE" ? "approve" : "reject"}`, "assistance", d.id, { amount: d.amountApproved, onTime: Date.now() <= a.dueAt.getTime() });
    revalidatePath(`/espace/assistances/${d.id}`);
    return { ok: true, message: "Décision enregistrée et notifiée au membre." };
  });
}

/** Crée l'ordre de paiement de l'assistance (première signature apposée si le créateur est signataire). */
export async function orderFromAssistanceAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid() }), form, async ({ id }) => {
    const user = await assertPermission("orders:create");
    const [a] = await db
      .select({ a: assistanceRequests, firstName: members.firstName, lastName: members.lastName })
      .from(assistanceRequests)
      .innerJoin(members, eq(members.id, assistanceRequests.memberId))
      .where(eq(assistanceRequests.id, id));
    if (!a || a.a.status !== "APPROUVE" || !a.a.amountApproved) throw new UserError("Le dossier doit être approuvé avec un montant.");
    const [existing] = await db.select({ id: paymentOrders.id }).from(paymentOrders).where(and(eq(paymentOrders.assistanceId, id), inArray(paymentOrders.status, ["BROUILLON", "SOUMIS", "APPROUVE", "PAYE"])));
    if (existing) throw new UserError("Un ordre de paiement existe déjà pour ce dossier.");
    const [op] = await db
      .insert(paymentOrders)
      .values({
        number: await nextReference("OP"),
        beneficiary: `${a.firstName} ${a.lastName}`,
        purpose: `${ASSISTANCE_TYPE_LABELS[a.a.type]} (dossier ${a.a.reference})`,
        amount: a.a.amountApproved,
        category: "ASSISTANCE",
        status: "SOUMIS",
        assistanceId: id,
        createdById: user.id,
        submittedAt: new Date(),
      })
      .returning();
    if (ORDER_SIGNER_ROLES.includes(user.role)) await db.insert(orderSignatures).values({ orderId: op.id, userId: user.id, role: user.role });
    await notifyRoles(ORDER_SIGNER_ROLES, `Ordre de paiement ${op.number} à signer`, `${op.beneficiary} · ${op.amount} F CFA`, `/espace/finances/ordres/${op.id}`);
    await audit(user, "order.create", "payment_order", op.id, { assistanceId: id, amount: op.amount });
    revalidatePath(`/espace/assistances/${id}`);
    return { ok: true, message: `Ordre ${op.number} créé et soumis à signature.` };
  });
}

const delegationSchema = z.object({
  assistanceId: zs.uuid(),
  title: zs.text(190),
  destination: zs.text(190),
  departureDate: zs.date(),
  leaderId: zs.uuid(),
  budget: zs.amount(0),
  memberIds: z.string().max(2000),
});

export async function createDelegationAction(_p: ActionState, form: FormData): Promise<ActionState> {
  const ids = form.getAll("memberIds").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x));
  form.set("memberIds", ids.join(","));
  return runAction(delegationSchema, form, async (d) => {
    const user = await assertPermission("assistance:process");
    const s = await getSettings();
    const list = [...new Set([d.leaderId, ...ids])];
    const [a] = await db.select().from(assistanceRequests).where(eq(assistanceRequests.id, d.assistanceId));
    if (!a) throw new UserError("Dossier introuvable.");
    const max = ["MARIAGE", "ORDINATION"].includes(a.type) ? 3 : a.outsideYaounde ? s.assistance.delegationMaxOutsideYaounde : 20;
    if (list.length > max) throw new UserError(`Délégation limitée à ${max} membres pour ce type d'événement (art. 13 RI).`);
    const [dl] = await db.insert(delegations).values({ assistanceId: d.assistanceId, title: d.title, destination: d.destination, departureDate: d.departureDate, leaderId: d.leaderId, budget: d.budget }).returning();
    await db.insert(delegationMembers).values(list.map((memberId) => ({ delegationId: dl.id, memberId })));
    const accounts = await db.select({ id: users.id }).from(users).where(inArray(users.memberId, list));
    await notifyUsers(accounts.map((x) => x.id), "Vous êtes désigné(e) dans une délégation", `${d.title} · départ le ${d.departureDate}`, `/espace/assistances/${d.assistanceId}`);
    await audit(user, "delegation.create", "delegation", dl.id, { members: list.length, budget: d.budget });
    revalidatePath(`/espace/assistances/${d.assistanceId}`);
    return { ok: true, message: "Délégation constituée. Les membres désignés sont notifiés." };
  });
}

const reportSchema = z.object({ delegationId: zs.uuid(), assistanceId: zs.uuid(), report: zs.text(4000, 20), amountSpent: zs.amount(0) });

/** Compte rendu de délégation : obligation de rendre compte au retour (art. 13 RI). */
export async function reportDelegationAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(reportSchema, form, async (d) => {
    const user = await assertUser();
    const [dl] = await db.select().from(delegations).where(eq(delegations.id, d.delegationId));
    if (!dl) throw new UserError("Délégation introuvable.");
    const isLeader = user.memberId && dl.leaderId === user.memberId;
    if (!isLeader && !hasPermission(user, "assistance:process")) throw new UserError("Seul le chef de délégation ou le Bureau peut déposer le compte rendu.");
    await db.update(delegations).set({ report: d.report, amountSpent: d.amountSpent, reportedAt: new Date() }).where(eq(delegations.id, d.delegationId));
    await notifyRoles(["PRESIDENT", "TRESORIER", "SECRETAIRE_GENERAL"], "Compte rendu de délégation déposé", dl.title, `/espace/assistances/${d.assistanceId}`);
    await audit(user, "delegation.report", "delegation", d.delegationId, { amountSpent: d.amountSpent, budget: dl.budget });
    revalidatePath(`/espace/assistances/${d.assistanceId}`);
    return { ok: true, message: "Compte rendu enregistré." };
  });
}

/** Ouvre la campagne de contribution liée au dossier (contribution spéciale décès ou prime de bonne séparation). */
export async function campaignFromAssistanceAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), kind: z.enum(["SPECIALE", "BONNE_SEPARATION"]) }), form, async ({ id, kind }) => {
    const user = await assertPermission("campaigns:write");
    const [a] = await db
      .select({ a: assistanceRequests, m: members })
      .from(assistanceRequests)
      .innerJoin(members, eq(members.id, assistanceRequests.memberId))
      .where(eq(assistanceRequests.id, id));
    if (!a) throw new UserError("Dossier introuvable.");
    const s = await getSettings();
    const years = seniorityYears(a.m.joinDate);
    let perMember: number | null = null;
    if (kind === "SPECIALE" && years <= s.assistance.specialContributionMinYears)
      throw new UserError(`La contribution spéciale concerne les membres de plus de ${s.assistance.specialContributionMinYears} ans d'ancienneté (art. 11 RI).`);
    if (kind === "BONNE_SEPARATION") {
      perMember = separationPerMember(s.separation.tranches, s.separation.minYears, years);
      if (perMember === null) throw new UserError(`Prime réservée aux membres d'au moins ${s.separation.minYears} ans d'ancienneté ininterrompue (art. 14 RI).`);
    }
    const [c] = await db
      .insert(campaigns)
      .values({
        title: kind === "SPECIALE" ? `Contribution spéciale : ${a.m.firstName} ${a.m.lastName}` : `Prime de bonne séparation : ${a.m.firstName} ${a.m.lastName}`,
        type: kind,
        beneficiaryMemberId: a.m.id,
        amountPerMember: perMember,
        assistanceId: id,
        description: `Ouverte depuis le dossier ${a.a.reference}.`,
        createdById: user.id,
      })
      .returning();
    await audit(user, "campaign.create", "campaign", c.id, { kind, assistanceId: id });
    redirect(`/espace/contributions/${c.id}`);
  });
}
