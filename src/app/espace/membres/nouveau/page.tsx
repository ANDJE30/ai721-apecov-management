import Link from "next/link";
import { db } from "@/db";
import { emiTeams } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { Card, CardBody, PageHeader } from "@/components/ui/card";
import { MemberForm } from "../member-form";
import { createMemberAction } from "../actions";

export const metadata = { title: "Nouveau membre" };

export default async function NewMemberPage() {
  await requirePermission("members:write");
  const teams = await db.select({ value: emiTeams.id, label: emiTeams.name }).from(emiTeams).orderBy(emiTeams.name);
  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/espace/membres" className="hover:underline">Membres</Link>}
        title="Inscrire un membre"
        description="Le matricule et le QR code de la carte de membre sont générés automatiquement."
      />
      <Card>
        <CardBody>
          <MemberForm action={createMemberAction} teams={teams} submitLabel="Inscrire le membre" />
        </CardBody>
      </Card>
    </>
  );
}
