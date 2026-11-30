"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { electionBallots, electionCandidates, electionVoters, elections, users } from "@/db/schema";
import { runAction, UserError, zs, type ActionState } from "@/lib/action";
import { assertPermission, assertUser } from "@/lib/auth/dal";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";
import { standingOf } from "@/lib/standing";
import { todayIso } from "@/lib/format";

const POSITIONS = ["PRESIDENT", "VICE_PRESIDENT", "SECRETAIRE_GENERAL", "SECRETAIRE_ADJOINT", "TRESORIER", "COMMISSAIRE_COMPTES", "COMMISSION_CONTROLE", "CONSEILLER", "DELEGUE", "CHARGE_MISSION"] as const;
const dt = () => z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Date et heure requises.");

const schema = z
  .object({
    title: zs.text(190),
    description: zs.optText(2000),
    position: z.union([z.literal(""), z.enum(POSITIONS)]).transform((v) => (v ? v : null)),
    startsAt: dt(),
    endsAt: dt(),
    onlyInGoodStanding: zs.bool(),
  })
  .refine((d) => d.endsAt > d.startsAt, { path: ["endsAt"], message: "La clôture doit suivre l'ouverture." });

export async function createElectionAction(_p: ActionState, form: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(schema, form, async (d) => {
    const user = await assertPermission("elections:manage");
    const [e] = await db
      .insert(elections)
      .values({ ...d, startsAt: new Date(`${d.startsAt}:00+01:00`), endsAt: new Date(`${d.endsAt}:00+01:00`), createdById: user.id })
      .returning();
    id = e.id;
    await audit(user, "election.create", "election", e.id);
    return { ok: true };
  });
  if (res?.ok && id) redirect(`/espace/elections/${id}`);
  return res;
}

export async function addCandidateAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ electionId: zs.uuid(), memberId: zs.uuid(), statement: zs.optText(1000) }), form, async (d) => {
    const user = await assertPermission("elections:manage");
    const [e] = await db.select().from(elections).where(eq(elections.id, d.electionId));
    if (!e || e.status !== "BROUILLON") throw new UserError("Les candidatures sont figées une fois le vote ouvert.");
    const [dup] = await db.select().from(electionCandidates).where(and(eq(electionCandidates.electionId, d.electionId), eq(electionCandidates.memberId, d.memberId)));
    if (dup) throw new UserError("Ce membre est déjà candidat.");
    await db.insert(electionCandidates).values(d);
    await audit(user, "election.candidate_add", "election", d.electionId, { memberId: d.memberId });
    revalidatePath(`/espace/elections/${d.electionId}`);
    return { ok: true, message: "Candidature enregistrée." };
  });
}

export async function setElectionStatusAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ id: zs.uuid(), status: z.enum(["OUVERTE", "CLOTUREE"]) }), form, async ({ id, status }) => {
    const user = await assertPermission("elections:manage");
    const [e] = await db.select().from(elections).where(eq(elections.id, id));
    if (!e) throw new UserError("Élection introuvable.");
    if (status === "OUVERTE") {
      if (e.status !== "BROUILLON") throw new UserError("Le vote a déjà été ouvert.");
      const cands = await db.select().from(electionCandidates).where(eq(electionCandidates.electionId, id));
      if (cands.length === 0) throw new UserError("Ajoutez au moins un candidat.");
      const all = await db.select({ id: users.id }).from(users).where(eq(users.isActive, true));
      await notifyUsers(all.map((u) => u.id), "Vote ouvert", e.title, `/espace/elections/${id}`);
    } else if (e.status !== "OUVERTE") throw new UserError("Seul un vote ouvert peut être clôturé.");
    await db.update(elections).set({ status }).where(eq(elections.id, id));
    await audit(user, `election.${status === "OUVERTE" ? "open" : "close"}`, "election", id);
    revalidatePath(`/espace/elections/${id}`);
    return { ok: true, message: status === "OUVERTE" ? "Vote ouvert, les membres sont notifiés." : "Vote clôturé : les résultats sont publiés." };
  });
}

/**
 * Vote à bulletin secret : le registre (qui a voté) et l'urne (quel choix) sont deux tables
 * sans lien ; le bulletin ne porte que la date du jour, pas l'heure, pour empêcher le recoupement.
 */
export async function castVoteAction(_p: ActionState, form: FormData): Promise<ActionState> {
  return runAction(z.object({ electionId: zs.uuid(), choice: z.union([z.literal("BLANC"), zs.uuid()]) }), form, async ({ electionId, choice }) => {
    const user = await assertUser();
    const [e] = await db.select().from(elections).where(eq(elections.id, electionId));
    const now = Date.now();
    if (!e || e.status !== "OUVERTE" || now < e.startsAt.getTime() || now > e.endsAt.getTime()) throw new UserError("Le vote n'est pas ouvert.");
    if (!user.memberId) throw new UserError("Seuls les membres votent.");
    if (e.onlyInGoodStanding) {
      const st = await standingOf(user.memberId);
      if (!st?.inGoodStanding) throw new UserError("Seuls les membres en règle peuvent voter (art. 9 des statuts).");
    }
    if (choice !== "BLANC") {
      const [c] = await db.select().from(electionCandidates).where(and(eq(electionCandidates.id, choice), eq(electionCandidates.electionId, electionId)));
      if (!c) throw new UserError("Choix invalide.");
    }
    await db.transaction(async (tx) => {
      const inserted = await tx.insert(electionVoters).values({ electionId, userId: user.id }).onConflictDoNothing().returning();
      if (inserted.length === 0) throw new UserError("Vous avez déjà voté.");
      await tx.insert(electionBallots).values({ electionId, candidateId: choice === "BLANC" ? null : choice, castAt: todayIso() });
    });
    await audit(user, "election.vote", "election", electionId);
    revalidatePath(`/espace/elections/${electionId}`);
    return { ok: true, message: "Votre vote est enregistré. Il est anonyme : personne ne peut voir votre choix." };
  });
}
