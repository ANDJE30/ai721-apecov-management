import { desc, eq } from "drizzle-orm";
import { Laptop, Smartphone } from "lucide-react";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { isTwoFactorMandatory, requireUser } from "@/lib/auth/dal";
import { Alert, Card, CardBody, CardHeader, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { dateTimeFr } from "@/lib/format";
import { ChangePasswordForm, TwoFactorSetup } from "./security-forms";
import { revokeSessionAction } from "./actions";

export const metadata = { title: "Sécurité du compte" };

function device(ua: string | null) {
  const s = ua ?? "";
  const mobile = /Android|iPhone|iPad|Mobile/i.test(s);
  const browser = /Edg\//.test(s) ? "Edge" : /Chrome\//.test(s) ? "Chrome" : /Firefox\//.test(s) ? "Firefox" : /Safari\//.test(s) ? "Safari" : "Navigateur";
  const os = /Android/.test(s) ? "Android" : /iPhone|iPad/.test(s) ? "iOS" : /Windows/.test(s) ? "Windows" : /Mac OS/.test(s) ? "macOS" : /Linux/.test(s) ? "Linux" : "";
  return { mobile, label: `${browser}${os ? ` · ${os}` : ""}` };
}

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ mdp?: string; double?: string }> }) {
  const user = await requireUser({ allowTwoFactorSetup: true });
  const { mdp } = await searchParams;
  const mandatory = await isTwoFactorMandatory(user.role);
  const list = await db.select().from(sessions).where(eq(sessions.userId, user.id)).orderBy(desc(sessions.lastSeenAt));
  return (
    <>
      <PageHeader title="Sécurité du compte" description={user.email} />
      {mdp ? <Alert tone="success" className="mb-6">Mot de passe modifié. Vos autres sessions ont été fermées.</Alert> : null}
      {mandatory && !user.totpEnabled ? (
        <Alert tone="warning" title="Double authentification obligatoire pour votre fonction" className="mb-6">
          Votre rôle donne accès à la caisse, aux signatures ou à l&apos;administration. Configurez votre application d&apos;authentification ci-dessous : l&apos;espace de gestion
          s&apos;ouvrira ensuite normalement.
        </Alert>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Mot de passe" />
          <CardBody>
            <ChangePasswordForm />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Double authentification (TOTP)" />
          <CardBody>
            <TwoFactorSetup enabled={user.totpEnabled} mandatory={mandatory} />
          </CardBody>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Sessions ouvertes" description="Fermez toute session que vous ne reconnaissez pas, puis changez votre mot de passe." />
        <ul className="divide-y divide-border">
          {list.map((s) => {
            const d = device(s.userAgent);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                {d.mobile ? <Smartphone className="size-5 text-muted" /> : <Laptop className="size-5 text-muted" />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {d.label} {s.id === user.sessionId ? <Badge tone="green">Session actuelle</Badge> : null}
                  </p>
                  <p className="text-xs text-muted">
                    IP {s.ipAddress} · ouverte le {dateTimeFr(s.createdAt)} · active le {dateTimeFr(s.lastSeenAt)}
                  </p>
                </div>
                {s.id !== user.sessionId ? (
                  <InlineAction action={revokeSessionAction} fields={{ id: s.id }}>
                    Fermer
                  </InlineAction>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
