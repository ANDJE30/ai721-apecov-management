import { Card, CardBody, CardHeader, DescList } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { dateTimeFr } from "@/lib/format";
import type { users } from "@/db/schema";
import { CreateAccountForm, ResetLinkForm, UpdateAccountForm } from "./account-forms";
import { disableTwoFactorAction, revokeSessionsAction } from "./actions";

export function AccountPanel({
  memberId,
  memberEmail,
  memberName,
  account,
  roleLabels,
}: {
  memberId: string;
  memberEmail: string | null;
  memberName: string;
  account: typeof users.$inferSelect | null;
  roleLabels: Record<string, string>;
}) {
  const roles = Object.entries(roleLabels).map(([value, label]) => ({ value, label }));
  if (!account) {
    return (
      <Card>
        <CardHeader title="Créer un compte d'accès" description="Le membre pourra consulter ses cotisations, sa carte, déposer une demande d'assistance et voter." />
        <CardBody className="max-w-lg">
          <CreateAccountForm memberId={memberId} defaultEmail={memberEmail} defaultName={memberName} roles={roles} />
        </CardBody>
      </Card>
    );
  }
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Compte d'accès" />
        <CardBody className="space-y-5">
          <DescList
            items={[
              { label: "Identifiant", value: account.email },
              { label: "Rôle", value: roleLabels[account.role] },
              { label: "État", value: account.isActive ? <Badge tone="green">Actif</Badge> : <Badge tone="red">Désactivé</Badge> },
              { label: "Double authentification", value: account.totpEnabled ? <Badge tone="green">Activée</Badge> : <Badge>Non activée</Badge> },
              { label: "Dernière connexion", value: dateTimeFr(account.lastLoginAt) },
              { label: "Verrouillé jusqu'à", value: account.lockedUntil && account.lockedUntil > new Date() ? dateTimeFr(account.lockedUntil) : "—" },
            ]}
          />
          <UpdateAccountForm userId={account.id} role={account.role} isActive={account.isActive} roles={roles} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Assistance à la connexion" />
        <CardBody className="space-y-5">
          <ResetLinkForm userId={account.id} />
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <InlineAction action={revokeSessionsAction} fields={{ userId: account.id }} confirm="Fermer toutes les sessions ouvertes de ce compte ?">
              Fermer les sessions
            </InlineAction>
            {account.totpEnabled ? (
              <InlineAction action={disableTwoFactorAction} fields={{ userId: account.id }} confirm="Désactiver la double authentification de ce compte ?">
                Réinitialiser la 2FA
              </InlineAction>
            ) : null}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
