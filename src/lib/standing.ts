import "server-only";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { fines, members, payments } from "@/db/schema";
import { computeStanding, type Standing } from "./business";
import { currentPeriod } from "./format";
import { getSettings } from "./settings";

type MemberLite = {
  id: string;
  status: string;
  category: string;
  joinDate: string;
  leftDate: string | null;
};

/** Calcule la situation (« en règle ») d'un ensemble de membres en deux requêtes. */
export async function standingsFor(list: MemberLite[]): Promise<Map<string, Standing>> {
  const out = new Map<string, Standing>();
  if (list.length === 0) return out;
  const ids = list.map((m) => m.id);
  const s = await getSettings();
  const [paid, unpaidFines] = await Promise.all([
    db
      .select({ memberId: payments.memberId, period: payments.period })
      .from(payments)
      .where(and(inArray(payments.memberId, ids), eq(payments.type, "COTISATION"), eq(payments.status, "VALIDE"))),
    db
      .select({ memberId: fines.memberId, total: sql<number>`coalesce(sum(${fines.amount}),0)::int` })
      .from(fines)
      .where(and(inArray(fines.memberId, ids), eq(fines.status, "IMPAYEE")))
      .groupBy(fines.memberId),
  ]);
  const paidMap = new Map<string, Set<string>>();
  for (const p of paid) {
    if (!p.memberId || !p.period) continue;
    if (!paidMap.has(p.memberId)) paidMap.set(p.memberId, new Set());
    paidMap.get(p.memberId)!.add(p.period);
  }
  const fineMap = new Map(unpaidFines.map((f) => [f.memberId, Number(f.total)]));
  const current = currentPeriod();
  for (const m of list) {
    out.set(
      m.id,
      computeStanding({
        status: m.status,
        category: m.category,
        joinDate: m.joinDate,
        leftDate: m.leftDate,
        paidPeriods: paidMap.get(m.id) ?? new Set(),
        unpaidFinesAmount: fineMap.get(m.id) ?? 0,
        monthlyAmount: s.dues.monthlyAmount,
        startPeriod: s.dues.startPeriod,
        graceMonths: s.dues.graceMonths,
        current,
      }),
    );
  }
  return out;
}

export async function standingOf(memberId: string): Promise<Standing | null> {
  const [m] = await db
    .select({ id: members.id, status: members.status, category: members.category, joinDate: members.joinDate, leftDate: members.leftDate })
    .from(members)
    .where(eq(members.id, memberId));
  if (!m) return null;
  return (await standingsFor([m])).get(m.id) ?? null;
}

/** Membres actifs (hors départs) avec leur situation. */
export async function activeMembersWithStanding() {
  const list = await db
    .select({
      id: members.id,
      matricule: members.matricule,
      firstName: members.firstName,
      lastName: members.lastName,
      status: members.status,
      category: members.category,
      joinDate: members.joinDate,
      leftDate: members.leftDate,
      phone: members.phone,
      collegeFunction: members.collegeFunction,
    })
    .from(members)
    .where(and(ne(members.status, "DECEDE"), ne(members.status, "RADIE")))
    .orderBy(members.lastName, members.firstName);
  const st = await standingsFor(list);
  return list.map((m) => ({ ...m, standing: st.get(m.id)! }));
}
