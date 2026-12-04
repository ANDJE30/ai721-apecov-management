import { requirePermission } from "@/lib/auth/dal";
import { getSettings } from "@/lib/settings";
import { Alert, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
import { AssistanceForm, AssociationForm, DuesForm, FinesForm, GovernanceForm, SecurityForm, SeparationForm } from "./settings-forms";

export const metadata = { title: "Paramètres" };

export default async function SettingsPage() {
  await requirePermission("settings:write");
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Paramètres" description="Les règles chiffrées des statuts et du règlement intérieur, modifiables sans intervention technique." />
      {!s.assistance.baremeConfirmed ? (
        <Alert tone="warning" className="mb-6" title="Barème d'assistance provisoire">
          La page du règlement intérieur qui contient le barème (article 13) manque dans la version numérique reçue. Remplacez les montants
          ci-dessous par ceux de la brochure imprimée puis cochez la case de confirmation.
        </Alert>
      ) : null}
      <div className="space-y-6">
        <Card>
          <CardHeader title="Identité de l'association" description="Affichée sur la vitrine, les reçus et les cartes." />
          <CardBody>
            <AssociationForm initial={s.association} />
          </CardBody>
        </Card>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Cotisations" />
            <CardBody>
              <DuesForm initial={s.dues} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Amendes" />
            <CardBody>
              <FinesForm initial={s.fines} />
            </CardBody>
          </Card>
        </div>
        <Card>
          <CardHeader title="Assistance aux membres" />
          <CardBody>
            <AssistanceForm initial={s.assistance} />
          </CardBody>
        </Card>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Prime de bonne séparation" />
            <CardBody>
              <SeparationForm initial={s.separation} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Gouvernance" />
            <CardBody>
              <GovernanceForm initial={s.governance} />
            </CardBody>
          </Card>
        </div>
        <Card>
          <CardHeader title="Sécurité des comptes" description="Fonctions tenues d'utiliser un code à 6 chiffres en plus du mot de passe." />
          <CardBody>
            <SecurityForm initial={s.security} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
