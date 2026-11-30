import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { KeyRound } from "lucide-react";
import { db } from "@/db";
import { members, users } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { FilterBar } from "@/components/ui/filters";
import { dateTimeFr } from "@/lib/format";
import { CreateAccountForm, ResetLinkForm, UpdateAccountForm } from "../account-forms";

export const metadata = { title: "Comptes et rôles" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePermission("users:manage");
  const sp = await searchParams;
  const rows = await db
    .select({ u: users, matricule: members.matricule })
    .from(users)
    .leftJoin(members, eq(members.id, users.memberId))
    .orderBy(desc(users.lastLoginAt));
  const q = (sp.q ?? "").toLowerCase();
  const list = rows.filter((r) => (!q || `${r.u.displayName} ${r.u.email}`.toLowerCase().includes(q)) && (!sp.role || r.u.role === sp.role));
  const roles = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }));
  return (
    <>
      <PageHeader
        title="Comptes et rôles"
        description="Chaque rôle n'ouvre que les écrans de sa fonction (séparation des tâches). Pour un membre, créez de préférence le compte depuis sa fiche."
        actions={
          <Modal trigger={<><KeyRound className="size-4" /> Nouveau compte</>} title="Créer un compte">
            <CreateAccountForm roles={roles} />
          </Modal>
        }
      />
      <Card>
        <FilterBar q={sp.q} placeholder="Nom ou e-mail…" selects={[{ name: "role", label: "Tous les rôles", value: sp.role, options: roles }]} />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Compte</th>
                <th>Rôle</th>
                <th className="hidden md:table-cell">Dernière connexion</th>
                <th className="hidden sm:table-cell">Sécurité</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map(({ u, matricule }) => (
                <tr key={u.id}>
                  <td>
                    <p className="font-semibold">{u.displayName}</p>
                    <p className="text-xs text-muted">
                      {u.email}
                      {matricule && u.memberId ? (
                        <>
                          {" · "}
                          <Link href={`/espace/membres/${u.memberId}?onglet=compte`} className="hover:underline">{matricule}</Link>
                        </>
                      ) : null}
                    </p>
                  </td>
                  <td>
                    <Badge tone={u.role === "MEMBRE" ? "gray" : u.role === "SUPER_ADMIN" ? "orange" : "blue"}>{ROLE_LABELS[u.role]}</Badge>
                  </td>
                  <td className="hidden text-muted md:table-cell">{dateTimeFr(u.lastLoginAt)}</td>
                  <td className="hidden sm:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {!u.isActive ? <Badge tone="red">Désactivé</Badge> : null}
                      {u.totpEnabled ? <Badge tone="green">2FA</Badge> : <Badge>Sans 2FA</Badge>}
                      {u.lockedUntil && u.lockedUntil > new Date() ? <Badge tone="amber">Verrouillé</Badge> : null}
                      {u.mustChangePassword ? <Badge tone="amber">Mot de passe provisoire</Badge> : null}
                    </div>
                  </td>
                  <td className="text-right">
                    <Modal trigger="Gérer" title={u.displayName} variant="outline" size="sm">
                      <div className="space-y-6">
                        <UpdateAccountForm userId={u.id} role={u.role} isActive={u.isActive} roles={roles} />
                        <div className="border-t border-border pt-5">
                          <ResetLinkForm userId={u.id} />
                        </div>
                      </div>
                    </Modal>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
