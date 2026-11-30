import "server-only";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, fines, members } from "@/db/schema";

export async function memberOptions(opts: { includeInactive?: boolean } = {}) {
  const rows = await db
    .select({ id: members.id, firstName: members.firstName, lastName: members.lastName, matricule: members.matricule })
    .from(members)
    .where(opts.includeInactive ? undefined : and(ne(members.status, "DECEDE"), ne(members.status, "RADIE")))
    .orderBy(asc(members.lastName), asc(members.firstName));
  return rows.map((m) => ({ value: m.id, label: `${m.lastName} ${m.firstName} (${m.matricule})` }));
}

export async function paymentFormOptions() {
  const [mem, camps, fineRows] = await Promise.all([
    memberOptions(),
    db.select({ value: campaigns.id, label: campaigns.title, amount: campaigns.amountPerMember }).from(campaigns).where(eq(campaigns.status, "OUVERTE")),
    db
      .select({ value: fines.id, reason: fines.reason, memberId: fines.memberId, amount: fines.amount })
      .from(fines)
      .where(inArray(fines.status, ["IMPAYEE"])),
  ]);
  return {
    members: mem,
    campaigns: camps,
    fines: fineRows.map((f) => ({ value: f.value, label: `${f.reason} (${f.amount} F)`, memberId: f.memberId, amount: f.amount })),
  };
}
