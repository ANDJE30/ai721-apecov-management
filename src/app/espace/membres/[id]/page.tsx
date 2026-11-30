import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { Pencil, QrCode, Trash2, UserPlus } from "lucide-react";
import { db } from "@/db";
import { assistanceRequests, emiTeams, familyMembers, fines, mandates, members, payments, sanctions, users } from "@/db/schema";
import { requirePermission, hasPermission } from "@/lib/auth/dal";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { standingOf } from "@/lib/standing";
import { expectedPeriods, seniorityYears } from "@/lib/business";
import { getSettings } from "@/lib/settings";
import {
  ASSISTANCE_STATUS_LABELS, ASSISTANCE_TYPE_LABELS, CATEGORY_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, PAYMENT_TYPE_LABELS,
  POSITION_LABELS, RELATION_LABELS, SANCTION_LABELS, STATUS_LABELS, currentPeriod, dateFr, dateTimeFr, fcfa, periodLabel,
} from "@/lib/format";
import { Alert, Card, CardBody, CardHeader, DescList, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Tabs } from "@/components/ui/filters";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { addFamilyAction, deleteMemberAction, regenerateCardAction, removeFamilyAction } from "../actions";
import { FamilyForm } from "./family-form";
import { AccountPanel } from "@/app/espace/administration/account-panel";

export const metadata = { title: "Fiche membre" };

export default async function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requirePermission("members:read");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [m] = await db.select().from(members).where(eq(members.id, id));
  if (!m) notFound();
  const tab = sp.onglet ?? "infos";
  const [standing, settings, family, team, mandateRows, account] = await Promise.all([
    standingOf(id),
    getSettings(),
    db.select().from(familyMembers).where(eq(familyMembers.memberId, id)),
    m.emiTeamId ? db.select().from(emiTeams).where(eq(emiTeams.id, m.emiTeamId)) : Promise.resolve([]),
    db.select().from(mandates).where(eq(mandates.memberId, id)).orderBy(desc(mandates.startDate)),
    db.select().from(users).where(eq(users.memberId, id)),
  ]);
  const canWrite = hasPermission(user, "members:write");
  const years = seniorityYears(m.joinDate);

  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/espace/membres" className="hover:underline">Membres</Link>}
        title={`${m.firstName} ${m.lastName}`}
        description={`${m.matricule} · ${CATEGORY_LABELS[m.category]} · ${years} an(s) d'ancienneté`}
        actions={
          canWrite ? (
            <>
              <ButtonLink href={`/espace/membres/${id}/modifier`} variant="outline">
                <Pencil className="size-4" /> Modifier
              </ButtonLink>
              {hasPermission(user, "members:delete") ? (
                <InlineAction action={deleteMemberAction} fields={{ id }} variant="danger" size="md" confirm="Supprimer définitivement ce membre ? Cette action est irréversible.">
                  <Trash2 className="size-4" /> Supprimer
                </InlineAction>
              ) : null}
            </>
          ) : null
        }
      />
      {sp.cree ? <Alert tone="success" className="mb-4">Membre inscrit. Matricule attribué : {m.matricule}.</Alert> : null}
      {sp.maj ? <Alert tone="success" className="mb-4">Fiche mise à jour.</Alert> : null}

      <div className="mb-6 flex flex-wrap gap-2">
        <StatusBadge status={m.status} label={STATUS_LABELS[m.status]} />
        {standing?.inGoodStanding ? <Badge tone="green">En règle</Badge> : <Badge tone="red">Pas en règle</Badge>}
        {mandateRows.filter((x) => x.isActive).map((x) => (
          <Badge key={x.id} tone="blue">{POSITION_LABELS[x.position]}</Badge>
        ))}
        {team[0] ? <Badge tone="teal">{team[0].name}</Badge> : null}
      </div>

      <Tabs
        base={`/espace/membres/${id}`}
        active={tab}
        tabs={[
          { key: "infos", label: "Informations" },
          { key: "famille", label: "Ayants droit", count: family.length },
          { key: "cotisations", label: "Cotisations" },
          { key: "solidarite", label: "Solidarité et discipline" },
          ...(hasPermission(user, "users:manage") ? [{ key: "compte", label: "Compte d'accès" }] : []),
        ]}
      />

      {tab === "infos" ? (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Card>
            <CardHeader title="Coordonnées et situation" />
            <CardBody>
              <DescList
                items={[
                  { label: "Téléphone", value: m.phone },
                  { label: "WhatsApp", value: m.whatsapp },
                  { label: "E-mail", value: m.email },
                  { label: "Adresse", value: m.address },
                  { label: "Date de naissance", value: dateFr(m.birthDate) },
                  { label: "Sexe", value: m.gender === "F" ? "Féminin" : m.gender === "M" ? "Masculin" : null },
                  { label: "Fonction au collège", value: m.collegeFunction },
                  { label: "Service", value: m.department },
                  { label: "Date d'entrée", value: dateFr(m.joinDate) },
                  { label: "Date de départ", value: m.leftDate ? dateFr(m.leftDate) : null },
                  { label: "Personne à prévenir", value: m.emergencyContact },
                  { label: "Observations", value: m.notes },
                ]}
              />
            </CardBody>
          </Card>
          <div className="space-y-6">
            <Card>
              <CardHeader title="Situation financière" />
              <CardBody className="space-y-2 text-sm">
                <p>
                  Cotisations : <strong>{standing?.paid ?? 0}</strong> payée(s) sur <strong>{standing?.expected ?? 0}</strong> exigible(s)
                </p>
                <p>
                  Arriérés : <strong>{fcfa(standing?.arrearsAmount ?? 0)}</strong>
                </p>
                <p>
                  Amendes impayées : <strong>{fcfa(standing?.unpaidFines ?? 0)}</strong>
                </p>
                {standing?.reasons.length ? <p className="text-amber-700 dark:text-amber-400">{standing.reasons.join(" · ")}</p> : null}
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Carte de membre" />
              <CardBody className="space-y-3 text-sm">
                <p className="text-muted">Le QR code de la carte renvoie vers une page publique de vérification.</p>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href={`/espace/membres/${id}/carte`} variant="outline" size="sm">
                    <QrCode className="size-4" /> Afficher la carte
                  </ButtonLink>
                  {canWrite ? (
                    <InlineAction action={regenerateCardAction} fields={{ id }} confirm="Révoquer l'ancienne carte et générer un nouveau QR code ?">
                      Révoquer et régénérer
                    </InlineAction>
                  ) : null}
                </div>
              </CardBody>
            </Card>
            {mandateRows.length ? (
              <Card>
                <CardHeader title="Fonctions exercées" />
                <ul className="divide-y divide-border text-sm">
                  {mandateRows.map((x) => (
                    <li key={x.id} className="px-5 py-3">
                      <p className="font-semibold">{x.title || POSITION_LABELS[x.position]}</p>
                      <p className="text-xs text-muted">
                        {dateFr(x.startDate)} → {x.endDate ? dateFr(x.endDate) : "…"} {x.isActive ? "· en cours" : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "famille" ? (
        <Card>
          <CardHeader
            title="Ayants droit déclarés"
            description="Conjoint, enfants légitimes ou légitimés, père et mère : base de l'assistance (art. 12 et 13 RI)."
            actions={
              canWrite ? (
                <Modal trigger={<><UserPlus className="size-4" /> Ajouter</>} title="Ajouter un ayant droit">
                  <FamilyForm action={addFamilyAction} memberId={id} />
                </Modal>
              ) : null
            }
          />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Lien</th>
                  <th className="hidden sm:table-cell">Naissance</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {family.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-muted">Aucun ayant droit déclaré.</td>
                  </tr>
                ) : null}
                {family.map((f) => (
                  <tr key={f.id}>
                    <td className="font-medium">
                      {f.fullName} {f.isDeceased ? <Badge>Décédé(e)</Badge> : null}
                    </td>
                    <td>{RELATION_LABELS[f.relation]}</td>
                    <td className="hidden sm:table-cell">{dateFr(f.birthDate)}</td>
                    <td className="text-right">
                      {canWrite ? (
                        <InlineAction action={removeFamilyAction} fields={{ id: f.id, memberId: id }} confirm="Retirer cet ayant droit ?" variant="ghost">
                          Retirer
                        </InlineAction>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {tab === "cotisations" ? <DuesTab memberId={id} joinDate={m.joinDate} leftDate={m.leftDate} category={m.category} startPeriod={settings.dues.startPeriod} /> : null}
      {tab === "solidarite" ? <SolidarityTab memberId={id} /> : null}
      {tab === "compte" && hasPermission(user, "users:manage") ? (
        <AccountPanel memberId={id} memberEmail={m.email} memberName={`${m.firstName} ${m.lastName}`} account={account[0] ?? null} roleLabels={ROLE_LABELS} />
      ) : null}
    </>
  );
}

async function DuesTab({ memberId, joinDate, leftDate, category, startPeriod }: { memberId: string; joinDate: string; leftDate: string | null; category: string; startPeriod: string }) {
  const rows = await db.select().from(payments).where(eq(payments.memberId, memberId)).orderBy(desc(payments.paidAt));
  const paid = new Set(rows.filter((r) => r.type === "COTISATION" && r.status === "VALIDE").map((r) => r.period));
  const expected = category === "ORDINAIRE" ? expectedPeriods({ joinDate, leftDate, startPeriod, current: currentPeriod() }) : [];
  return (
    <div className="space-y-6">
      {expected.length ? (
        <Card>
          <CardHeader title="Grille des cotisations mensuelles" description={`Depuis ${periodLabel(expected[0], true)}`} />
          <CardBody>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
              {expected.map((p) => (
                <li
                  key={p}
                  className={`rounded-lg px-2 py-2 text-center text-xs font-semibold ${paid.has(p) ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-red-50 text-red-700 dark:bg-red-900/40 dark:text-red-300"}`}
                  title={paid.has(p) ? "Payée" : "Non payée"}
                >
                  {periodLabel(p)}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}
      <Card>
        <CardHeader title="Historique des paiements" />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Date</th>
                <th>Nature</th>
                <th className="hidden sm:table-cell">Mode</th>
                <th>Montant</th>
                <th>État</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-muted">Aucun paiement enregistré.</td>
                </tr>
              ) : null}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{dateFr(r.paidAt)}</td>
                  <td>
                    {PAYMENT_TYPE_LABELS[r.type]}
                    {r.period ? <span className="text-muted"> · {periodLabel(r.period)}</span> : null}
                  </td>
                  <td className="hidden sm:table-cell">{PAYMENT_METHOD_LABELS[r.method]}</td>
                  <td className="font-semibold tabular-nums">{fcfa(r.amount)}</td>
                  <td>
                    <StatusBadge status={r.status} label={PAYMENT_STATUS_LABELS[r.status]} />
                  </td>
                  <td className="text-right">
                    {r.status === "VALIDE" && r.receiptNumber ? (
                      <Link href={`/espace/recus/${r.id}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                        Reçu
                      </Link>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

async function SolidarityTab({ memberId }: { memberId: string }) {
  const [assist, fineRows, sanctionRows] = await Promise.all([
    db.select().from(assistanceRequests).where(eq(assistanceRequests.memberId, memberId)).orderBy(desc(assistanceRequests.submittedAt)),
    db.select().from(fines).where(eq(fines.memberId, memberId)).orderBy(desc(fines.issuedAt)),
    db.select().from(sanctions).where(and(eq(sanctions.memberId, memberId))).orderBy(desc(sanctions.startDate)),
  ]);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardHeader title="Assistances" />
        <ul className="divide-y divide-border">
          {assist.length === 0 ? <li className="px-5 py-5 text-sm text-muted">Aucune demande d&apos;assistance.</li> : null}
          {assist.map((a) => (
            <li key={a.id}>
              <Link href={`/espace/assistances/${a.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {a.reference} · {ASSISTANCE_TYPE_LABELS[a.type]}
                  </p>
                  <p className="text-xs text-muted">Déposé le {dateTimeFr(a.submittedAt)}</p>
                </div>
                {a.amountApproved ? <span className="text-sm font-semibold">{fcfa(a.amountApproved)}</span> : null}
                <StatusBadge status={a.status} label={ASSISTANCE_STATUS_LABELS[a.status]} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Amendes" />
        <ul className="divide-y divide-border text-sm">
          {fineRows.length === 0 ? <li className="px-5 py-5 text-muted">Aucune amende.</li> : null}
          {fineRows.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{f.reason}</p>
                <p className="text-xs text-muted">{dateFr(f.issuedAt)}</p>
              </div>
              <span className="font-semibold">{fcfa(f.amount)}</span>
              <StatusBadge status={f.status === "ANNULEE" ? "ANNULEE_F" : f.status} label={f.status === "IMPAYEE" ? "Impayée" : f.status === "PAYEE" ? "Payée" : "Annulée"} />
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Sanctions" />
        <ul className="divide-y divide-border text-sm">
          {sanctionRows.length === 0 ? <li className="px-5 py-5 text-muted">Aucune sanction.</li> : null}
          {sanctionRows.map((x) => (
            <li key={x.id} className="px-5 py-3">
              <p className="font-medium">{SANCTION_LABELS[x.type]}</p>
              <p className="text-xs text-muted">
                {x.decidedBy} · {dateFr(x.startDate)} {x.endDate ? `→ ${dateFr(x.endDate)}` : ""} · {x.reason}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
