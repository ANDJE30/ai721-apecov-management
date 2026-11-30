import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { standingOf } from "@/lib/standing";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui/card";
import { MemberCard, fiscalYearLabel } from "@/components/member-card";
import { PrintButton } from "@/components/print-button";
import { appUrl } from "@/lib/app-url";

export const metadata = { title: "Carte de membre" };

export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("members:read");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [m] = await db.select().from(members).where(eq(members.id, id));
  if (!m) notFound();
  const [standing, s] = await Promise.all([standingOf(id), getSettings()]);
  return (
    <>
      <PageHeader
        breadcrumb={
          <>
            <Link href="/espace/membres" className="hover:underline">Membres</Link> / <Link href={`/espace/membres/${id}`} className="hover:underline">{m.matricule}</Link>
          </>
        }
        title="Carte de membre"
        actions={<PrintButton label="Imprimer la carte" />}
      />
      <MemberCard member={m} appUrl={appUrl()} fiscalYear={fiscalYearLabel(s.dues.fiscalYearStartMonth)} inGoodStanding={Boolean(standing?.inGoodStanding)} />
    </>
  );
}
