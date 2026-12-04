import { KeyRound } from "lucide-react";
import { requireUser } from "@/lib/auth/dal";
import { Card, CardBody, PageHeader } from "@/components/ui/card";
import { ChangePasswordForm } from "../security-forms";

export const metadata = { title: "Choisir un mot de passe" };

export default async function FirstPasswordPage() {
  const user = await requireUser({ allowPasswordChange: true, allowTwoFactorSetup: true });
  return (
    <>
      <PageHeader title="Choisissez votre mot de passe" description={`Compte ${user.email}`} />
      <Card className="max-w-xl">
        <CardBody>
          <div className="mb-5 flex gap-3 rounded-xl bg-accent-50 p-4 text-sm text-accent-800 dark:bg-accent-900/30 dark:text-accent-200">
            <KeyRound className="size-5 shrink-0" />
            <p>
              {user.mustChangePassword
                ? "Votre mot de passe actuel est provisoire. Remplacez-le avant d'accéder à l'espace : personne d'autre que vous ne doit le connaître."
                : "Changez votre mot de passe."}
            </p>
          </div>
          <ChangePasswordForm />
        </CardBody>
      </Card>
    </>
  );
}
