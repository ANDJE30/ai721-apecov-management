import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { Bell } from "lucide-react";
import { db } from "@/db";
import { assistanceRequests, contactMessages, membershipRequests, notifications, paymentOrders, payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { NAV } from "@/components/espace/nav-config";
import { MobileSidebar, Sidebar } from "@/components/espace/sidebar";
import { UserMenu } from "@/components/espace/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { initials } from "@/lib/format";

export const metadata: Metadata = { title: { default: "Espace de gestion", template: "%s · Espace APECOV" }, robots: { index: false, follow: false } };

export default async function EspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");

  const sections = NAV.map((s) => ({
    ...s,
    items: s.items.filter(
      (it) =>
        (!it.perm || can(user.role, it.perm)) &&
        (!it.anyPerm || it.anyPerm.some((p) => can(user.role, p))) &&
        (!it.memberOnly || user.memberId),
    ),
  })).filter((s) => s.items.length > 0);

  const zero = Promise.resolve([{ n: 0 }]);
  const [[unread], [pendingPay], [pendingAssist], [toSign], [requests], [messages]] = await Promise.all([
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt))),
    can(user.role, "dues:validate") ? db.select({ n: count() }).from(payments).where(eq(payments.status, "EN_ATTENTE")) : zero,
    can(user.role, "assistance:process")
      ? db.select({ n: count() }).from(assistanceRequests).where(inArray(assistanceRequests.status, ["SOUMIS", "EN_ETUDE"]))
      : zero,
    can(user.role, "orders:sign") ? db.select({ n: count() }).from(paymentOrders).where(eq(paymentOrders.status, "SOUMIS")) : zero,
    can(user.role, "requests:process")
      ? db.select({ n: count() }).from(membershipRequests).where(eq(membershipRequests.status, "EN_ATTENTE"))
      : zero,
    can(user.role, "requests:process") ? db.select({ n: count() }).from(contactMessages).where(eq(contactMessages.isRead, false)) : zero,
  ]);
  const badges: Record<string, number> = {
    "/espace/notifications": unread.n,
    "/espace/cotisations": pendingPay.n,
    "/espace/assistances": pendingAssist.n,
    "/espace/finances": toSign.n,
    "/espace/communication": requests.n + messages.n,
  };
  const name = user.memberName ?? user.displayName;
  const [first, ...rest] = name.split(" ");

  return (
    <div className="min-h-dvh">
      <Sidebar sections={sections} badges={badges} />
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2">
            <MobileSidebar sections={sections} badges={badges} />
            <p className="hidden text-sm text-muted sm:block">
              Bonjour, <span className="font-semibold text-text">{first}</span>
            </p>
          </div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Link href="/espace/notifications" className="relative inline-flex size-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-text">
              <Bell className="size-5" aria-hidden />
              <span className="sr-only">Notifications{unread.n ? `, ${unread.n} non lues` : ""}</span>
              {unread.n ? <span aria-hidden className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-accent-600 text-[10px] font-bold text-white">{unread.n > 9 ? "9+" : unread.n}</span> : null}
            </Link>
            <UserMenu name={name} roleLabel={ROLE_LABELS[user.role]} initials={initials(first, rest.join(" ") || first)} hasMember={Boolean(user.memberId)} />
          </div>
        </header>
        <main id="contenu" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
