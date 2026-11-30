import Link from "next/link";
import { desc, inArray } from "drizzle-orm";
import { CalendarDays, Plus } from "lucide-react";
import { db } from "@/db";
import { meetings } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { MEETING_STATUS_LABELS, MEETING_TYPE_LABELS, dateTimeFr } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { MeetingForm } from "./meeting-forms";

export const metadata = { title: "Réunions" };

export default async function MeetingsPage() {
  const user = await requireUser();
  const bureau = hasPermission(user, "bureau:access");
  const rows = await db
    .select()
    .from(meetings)
    .where(bureau ? undefined : inArray(meetings.type, ["AG_ORDINAIRE", "AG_EXTRAORDINAIRE"]))
    .orderBy(desc(meetings.scheduledAt));
  const upcoming = rows.filter((m) => m.status === "PLANIFIEE");
  const past = rows.filter((m) => m.status !== "PLANIFIEE");
  const Item = ({ m }: { m: (typeof rows)[number] }) => (
    <li>
      <Link href={`/espace/reunions/${m.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-surface-2/60">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-brand-800 py-1.5 text-white">
          <span className="text-lg leading-none font-extrabold">{m.scheduledAt.getDate()}</span>
          <span className="text-[10px] uppercase">{m.scheduledAt.toLocaleDateString("fr-FR", { month: "short" })}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{m.title}</p>
          <p className="text-xs text-muted">
            {MEETING_TYPE_LABELS[m.type]} · {dateTimeFr(m.scheduledAt)} · {m.location}
          </p>
        </div>
        <div className="flex gap-1.5">
          {m.minutesApprovedAt ? <Badge tone="teal">CR adopté</Badge> : null}
          <StatusBadge status={m.status} label={MEETING_STATUS_LABELS[m.status]} />
        </div>
      </Link>
    </li>
  );
  return (
    <>
      <PageHeader
        title="Réunions et assemblées"
        description="BEX au moins une fois par mois ; AG de bilan le dernier mercredi de mai ; AG extraordinaire sur convocation (statuts art. 12 et 13, RI art. 1)."
        actions={
          hasPermission(user, "meetings:write") ? (
            <Modal trigger={<><Plus className="size-4" /> Planifier</>} title="Planifier une réunion" wide>
              <MeetingForm />
            </Modal>
          ) : null
        }
      />
      <div className="space-y-6">
        <Card>
          <h2 className="border-b border-border px-5 py-3 font-bold">À venir</h2>
          {upcoming.length ? <ul className="divide-y divide-border">{upcoming.map((m) => <Item key={m.id} m={m} />)}</ul> : <EmptyState icon={<CalendarDays className="size-6" />} title="Aucune réunion planifiée" />}
        </Card>
        <Card>
          <h2 className="border-b border-border px-5 py-3 font-bold">Historique</h2>
          {past.length ? <ul className="divide-y divide-border">{past.map((m) => <Item key={m.id} m={m} />)}</ul> : <EmptyState title="Aucune réunion passée" />}
        </Card>
      </div>
    </>
  );
}
