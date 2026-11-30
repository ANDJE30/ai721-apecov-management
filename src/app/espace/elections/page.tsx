import Link from "next/link";
import { desc } from "drizzle-orm";
import { Plus, Vote } from "lucide-react";
import { db } from "@/db";
import { elections } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { POSITION_LABELS, dateTimeFr } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { ElectionForm } from "./election-forms";

export const metadata = { title: "Élections" };

const LABEL: Record<string, string> = { BROUILLON: "En préparation", OUVERTE: "Vote ouvert", CLOTUREE: "Clôturé" };

export default async function ElectionsPage() {
  const user = await requireUser();
  const manage = hasPermission(user, "elections:manage");
  const rows = (await db.select().from(elections).orderBy(desc(elections.startsAt))).filter((e) => manage || e.status !== "BROUILLON");
  return (
    <>
      <PageHeader
        title="Élections et votes"
        description="Élections du Bureau, élections partielles sous deux semaines en cas de démission (RI art. 4, 5 et 9), consultations des membres."
        actions={manage ? <Modal trigger={<><Plus className="size-4" /> Nouveau scrutin</>} title="Créer un scrutin" wide><ElectionForm /></Modal> : null}
      />
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={<Vote className="size-6" />} title="Aucun scrutin" />
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((e) => (
              <li key={e.id}>
                <Link href={`/espace/elections/${e.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 hover:bg-surface-2/60">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{e.title}</p>
                    <p className="text-xs text-muted">{e.position ? `${POSITION_LABELS[e.position]} · ` : ""}{dateTimeFr(e.startsAt)} → {dateTimeFr(e.endsAt)}</p>
                  </div>
                  <StatusBadge status={e.status === "OUVERTE" ? "OUVERTE" : e.status === "CLOTUREE" ? "CLOTUREE" : "BROUILLON"} label={LABEL[e.status]} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
