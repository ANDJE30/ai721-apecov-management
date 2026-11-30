import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { emiTeams, members } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { Card, CardBody, PageHeader } from "@/components/ui/card";
import { MemberForm } from "../../member-form";
import { updateMemberAction } from "../../actions";

export const metadata = { title: "Modifier un membre" };

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("members:write");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [m] = await db.select().from(members).where(eq(members.id, id));
  if (!m) notFound();
  const teams = await db.select({ value: emiTeams.id, label: emiTeams.name }).from(emiTeams).orderBy(emiTeams.name);
  const member = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v === null || v === undefined ? null : String(v)]));
  return (
    <>
      <PageHeader
        breadcrumb={
          <>
            <Link href="/espace/membres" className="hover:underline">Membres</Link> / <Link href={`/espace/membres/${id}`} className="hover:underline">{m.matricule}</Link>
          </>
        }
        title={`Modifier : ${m.firstName} ${m.lastName}`}
      />
      <Card>
        <CardBody>
          <MemberForm action={updateMemberAction} member={member} teams={teams} submitLabel="Enregistrer les modifications" />
        </CardBody>
      </Card>
    </>
  );
}
