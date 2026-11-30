import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Bell } from "lucide-react";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/auth/dal";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { SubmitButton } from "@/components/ui/form";
import { dateTimeFr } from "@/lib/format";
import { revalidatePath } from "next/cache";

export const metadata = { title: "Notifications" };

async function markAllRead() {
  "use server";
  const user = await requireUser();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  revalidatePath("/espace", "layout");
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          rows.some((r) => !r.readAt) ? (
            <form action={markAllRead}>
              <SubmitButton variant="outline">Tout marquer comme lu</SubmitButton>
            </form>
          ) : null
        }
      />
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={<Bell className="size-6" />} title="Aucune notification" />
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((n) => (
              <li key={n.id} className={n.readAt ? "" : "bg-cyan-50/60 dark:bg-cyan-950/20"}>
                <Link href={n.link ?? "#"} className="flex gap-3 px-5 py-4 hover:bg-surface-2/60">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-accent-500"}`} />
                  <div className="min-w-0">
                    <p className="font-semibold">{n.title}</p>
                    {n.body ? <p className="text-sm text-muted">{n.body}</p> : null}
                    <p className="mt-1 text-xs text-muted">{dateTimeFr(n.createdAt)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
