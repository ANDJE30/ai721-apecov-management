"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attendances, decisions, meetings, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";
import { MEETING_TYPE_LABELS, dateTimeFr } from "@/lib/format";

const TYPES = ["AG_ORDINAIRE", "AG_EXTRAORDINAIRE", "BEX", "EMI", "COMMISSION", "AUTRE"] as const;

const schema = z.object({
  type: z.enum(TYPES),
  title: zs.text(190),
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Date et heure requises."),
  location: zs.text(190),
  agenda: zs.optText(5000),
  notify: zs.bool(),
});

export async function createMeetingAction(_p: ActionState, form: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(schema, form, async (d) => {
    const user = await assertPermission("meetings:write");
    const when = new Date(`${d.scheduledAt}:00+01:00`);
    const [m] = await db.insert(meetings).values({ type: d.type, title: d.title, scheduledAt: when, location: d.location, agenda: d.agenda, createdById: user.id }).returning();
    id = m.id;
    if (d.notify) {
      const isAG = d.type.startsWith("AG");
      const targets = isAG
        ? await db.select({ id: users.id }).from(users).where(eq(users.isActive, true))
        : await db.select({ id: users.id }).from(users).where(and(eq(users.isActive, true), ne(users.role, "MEMBRE")));
      await notifyUsers(targets.map((t) => t.id), `Convocation : ${MEETING_TYPE_LABELS[d.type]}`, `${d.title} · ${dateTimeFr(when)} · ${d.location}`, `/espace/reunions/${m.id}`);
    }
    await audit(user, "meeting.create", "meeting", m.id, { type: d.type });
    return { ok: true };
  });
  if (res?.ok && id) redirect(`/espace/reunions/${id}`);
  return res;
}

export async function saveAttendanceAction(_p: ActionState, form: FormData): Promise<ActionState> {
  const meetingId = String(form.get("meetingId") ?? "");
  return runAction(z.object({ meetingId: zs.uuid() }), form, async () => {
    const user = await assertPermission("meetings:write");
    const entries = [...form.entries()].filter(([k]) => k.startsWith("att_")).map(([k, v]) => ({ memberId: k.slice(4), status: String(v) }));
    const valid = entries.filter((e) => /^[0-9a-f-]{36}$/.test(e.memberId) && ["PRESENT", "ABSENT", "EXCUSE"].includes(e.status)) as { memberId: string; status: "PRESENT" | "ABSENT" | "EXCUSE" }[];
    await db.transaction(async (tx) => {
      await tx.delete(attendances).where(eq(attendances.meetingId, meetingId));
      if (valid.length) await tx.insert(attendances).values(valid.map((v) => ({ meetingId, ...v })));
    });
    await audit(user, "meeting.attendance", "meeting", meetingId, { count: valid.length });
    revalidatePath(`/espace/reunions/${meetingId}`);
    return { ok: true, message: `Feuille de présence enregistrée (${valid.filter((v) => v.status === "PRESENT").length} présents).` };
  });
}

export async function saveMinutesAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ meetingId: zs.uuid(), minutes: zs.text(30000, 10), status: z.enum(["PLANIFIEE", "TENUE", "ANNULEE"]) }), form, async (d) => {
    const user = await assertPermission("meetings:write");
    await db.update(meetings).set({ minutes: d.minutes, status: d.status }).where(eq(meetings.id, d.meetingId));
    await audit(user, "meeting.minutes", "meeting", d.meetingId);
    revalidatePath(`/espace/reunions/${d.meetingId}`);
    return { ok: true, message: "Compte rendu enregistré." };
  });
}

export async function approveMinutesAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ meetingId: zs.uuid() }), form, async ({ meetingId }) => {
    const user = await assertPermission("meetings:write");
    const [m] = await db.select().from(meetings).where(eq(meetings.id, meetingId));
    if (!m?.minutes) throw new UserError("Rédigez d'abord le compte rendu.");
    await db.update(meetings).set({ minutesApprovedAt: new Date(), status: "TENUE" }).where(eq(meetings.id, meetingId));
    if (m.type.startsWith("AG")) {
      const all = await db.select({ id: users.id }).from(users).where(eq(users.isActive, true));
      await notifyUsers(all.map((u) => u.id), "Compte rendu publié", m.title, `/espace/reunions/${meetingId}`);
    }
    await audit(user, "meeting.minutes_approved", "meeting", meetingId);
    revalidatePath(`/espace/reunions/${meetingId}`);
    return { ok: true, message: "Compte rendu adopté et diffusé." };
  });
}

export async function addDecisionAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ meetingId: zs.uuid(), text: zs.text(1000, 5), responsibleId: zs.optUuid(), dueDate: zs.optDate() }), form, async (d) => {
    const user = await assertPermission("meetings:write");
    await db.insert(decisions).values(d);
    if (d.responsibleId) {
      const acc = await db.select({ id: users.id }).from(users).where(eq(users.memberId, d.responsibleId));
      await notifyUsers(acc.map((a) => a.id), "Une décision vous est confiée", d.text, `/espace/reunions/${d.meetingId}`);
    }
    await audit(user, "decision.create", "meeting", d.meetingId);
    revalidatePath(`/espace/reunions/${d.meetingId}`);
    return { ok: true, message: "Décision ajoutée au suivi." };
  });
}

export async function decisionStatusAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), meetingId: zs.uuid(), status: z.enum(["A_FAIRE", "EN_COURS", "FAIT", "ABANDONNE"]) }), form, async (d) => {
    const user = await assertPermission("meetings:write");
    await db.update(decisions).set({ status: d.status }).where(eq(decisions.id, d.id));
    await audit(user, "decision.status", "decision", d.id, { status: d.status });
    revalidatePath(`/espace/reunions/${d.meetingId}`);
    return { ok: true };
  });
}
