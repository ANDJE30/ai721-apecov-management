import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { familyMembers } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { memberOptions } from "@/lib/options";
import { RELATION_LABELS, todayIso } from "@/lib/format";
import { Alert, Card, CardBody, PageHeader } from "@/components/ui/card";
import { NewAssistanceForm } from "../assistance-forms";
import { standingOf } from "@/lib/standing";

export const metadata = { title: "Demande d'assistance" };

export default async function NewAssistancePage() {
  const user = await requireUser();
  const canChoose = hasPermission(user, "assistance:process");
  if (!canChoose && !user.memberId) {
    return <Alert tone="warning">Votre compte n&apos;est rattaché à aucune fiche membre.</Alert>;
  }
  const [members, fam, standing] = await Promise.all([
    canChoose ? memberOptions() : Promise.resolve([]),
    user.memberId ? db.select().from(familyMembers).where(eq(familyMembers.memberId, user.memberId)) : Promise.resolve([]),
    user.memberId && !canChoose ? standingOf(user.memberId) : Promise.resolve(null),
  ]);
  return (
    <>
      <PageHeader breadcrumb={<Link href="/espace/assistances" className="hover:underline">Assistances</Link>} title="Déposer une demande d'assistance" description="Naissance, mariage, ordination, décès, maladie : le dossier part immédiatement au Président et au Vice-président." />
      {standing && !standing.inGoodStanding ? (
        <Alert tone="warning" className="mb-6" title="Vous n'êtes pas en règle">
          L&apos;assistance est due aux membres en règle (art. 12 RI). Vous pouvez déposer le dossier ; régularisez votre situation pour qu&apos;il soit accordé. Motif : {standing.reasons.join(", ")}.
        </Alert>
      ) : null}
      <Card>
        <CardBody>
          <NewAssistanceForm members={members} family={fam.map((f) => ({ value: f.id, label: `${f.fullName} (${RELATION_LABELS[f.relation]})` }))} today={todayIso()} canChooseMember={canChoose} />
        </CardBody>
      </Card>
    </>
  );
}
