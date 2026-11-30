import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray, ne } from "drizzle-orm";
import { CheckCircle2, CircleAlert, FileText, Users } from "lucide-react";
import { db } from "@/db";
import { assistanceRequests, attachments, campaigns, delegationMembers, delegations, members, paymentOrders, users } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { standingOf } from "@/lib/standing";
import { getSettings } from "@/lib/settings";
import { memberOptions } from "@/lib/options";
import { seniorityYears } from "@/lib/business";
import { ASSISTANCE_STATUS_LABELS, ASSISTANCE_TYPE_LABELS, ORDER_STATUS_LABELS, dateFr, dateTimeFr, fcfa, todayIso } from "@/lib/format";
import { Alert, Card, CardBody, CardHeader, DescList, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { SlaBadge } from "@/components/sla-badge";
import { DecisionForm, DelegationForm, ReportForm } from "../assistance-forms";
import { campaignFromAssistanceAction, orderFromAssistanceAction, studyAssistanceAction } from "../actions";

export const metadata = { title: "Dossier d'assistance" };

export default async function AssistancePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ depose?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const { depose } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db
    .select({ a: assistanceRequests, m: members, decider: users.displayName })
    .from(assistanceRequests)
    .innerJoin(members, eq(members.id, assistanceRequests.memberId))
    .leftJoin(users, eq(users.id, assistanceRequests.decidedById))
    .where(eq(assistanceRequests.id, id));
  if (!row) notFound();
  const { a, m } = row;
  const canRead = hasPermission(user, "assistance:read");
  const isOwner = user.memberId === a.memberId;
  if (!canRead && !isOwner) {
    // Les membres d'une délégation peuvent consulter le dossier pour déposer le compte rendu.
    const dl = user.memberId
      ? await db.select({ id: delegations.id }).from(delegations).innerJoin(delegationMembers, eq(delegationMembers.delegationId, delegations.id)).where(and(eq(delegations.assistanceId, id), eq(delegationMembers.memberId, user.memberId)))
      : [];
    if (!dl.length) notFound();
  }
  const canProcess = hasPermission(user, "assistance:process");
  const [standing, s, files, dls, orders, camps, priorMarriage] = await Promise.all([
    standingOf(m.id),
    getSettings(),
    db.select({ id: attachments.id, fileName: attachments.fileName, size: attachments.size }).from(attachments).where(and(eq(attachments.ownerType, "assistance"), eq(attachments.ownerId, id))),
    db.select({ d: delegations, leaderFirst: members.firstName, leaderLast: members.lastName }).from(delegations).leftJoin(members, eq(members.id, delegations.leaderId)).where(eq(delegations.assistanceId, id)),
    db.select().from(paymentOrders).where(eq(paymentOrders.assistanceId, id)),
    db.select().from(campaigns).where(eq(campaigns.assistanceId, id)),
    ["MARIAGE", "ORDINATION"].includes(a.type)
      ? db.select({ id: assistanceRequests.id }).from(assistanceRequests).where(and(eq(assistanceRequests.memberId, m.id), inArray(assistanceRequests.type, ["MARIAGE", "ORDINATION"]), inArray(assistanceRequests.status, ["APPROUVE", "VERSE"]), ne(assistanceRequests.id, id)))
      : Promise.resolve([]),
  ]);
  const dlMembers = dls.length
    ? await db
        .select({ delegationId: delegationMembers.delegationId, firstName: members.firstName, lastName: members.lastName })
        .from(delegationMembers)
        .innerJoin(members, eq(members.id, delegationMembers.memberId))
        .where(inArray(delegationMembers.delegationId, dls.map((x) => x.d.id)))
    : [];
  const years = seniorityYears(m.joinDate, new Date(`${a.eventDate}T12:00:00Z`));
  const open = ["SOUMIS", "EN_ETUDE"].includes(a.status);
  const checks = [
    { ok: Boolean(standing?.inGoodStanding), label: standing?.inGoodStanding ? "Membre en règle" : `Membre pas en règle (${standing?.reasons.join(", ")})` },
    { ok: m.status === "ACTIF" || a.type === "DECES_MEMBRE", label: `Statut : ${m.status.toLowerCase()}` },
    { ok: files.length > 0, label: files.length ? `${files.length} pièce(s) jointe(s)` : "Pièces à fournir ou à photocopier par le Bureau" },
    ...(["MARIAGE", "ORDINATION"].includes(a.type)
      ? [{ ok: priorMarriage.length === 0, label: priorMarriage.length ? "Assistance mariage/ordination déjà accordée une fois" : "Première assistance mariage/ordination" }]
      : []),
  ];
  const maxDelegation = ["MARIAGE", "ORDINATION"].includes(a.type) ? 3 : a.outsideYaounde ? s.assistance.delegationMaxOutsideYaounde : 10;
  const memberOpts = canProcess ? await memberOptions() : [];

  return (
    <>
      <PageHeader
        breadcrumb={<Link href="/espace/assistances" className="hover:underline">Assistances</Link>}
        title={`${a.reference} · ${ASSISTANCE_TYPE_LABELS[a.type]}`}
        description={`${m.firstName} ${m.lastName} (${m.matricule}) · déposé le ${dateTimeFr(a.submittedAt)}`}
      />
      {depose ? <Alert tone="success" className="mb-4">Dossier déposé. Le Président et le Vice-président sont prévenus ; réponse due avant le {dateTimeFr(a.dueAt)}.</Alert> : null}
      {!s.assistance.baremeConfirmed && canProcess ? (
        <Alert tone="warning" className="mb-4">Barème provisoire : vérifiez le montant au regard de l&apos;article 13 du règlement intérieur (Paramètres).</Alert>
      ) : null}
      <div className="mb-6 flex flex-wrap gap-2">
        <StatusBadge status={a.status} label={ASSISTANCE_STATUS_LABELS[a.status]} />
        {open ? <SlaBadge dueAt={a.dueAt} /> : null}
        {a.decidedAt ? (
          <Badge tone={a.decidedAt <= a.dueAt ? "green" : "amber"}>Décidé {a.decidedAt <= a.dueAt ? "dans" : "hors"} le délai</Badge>
        ) : null}
        {a.outsideYaounde ? <Badge tone="teal">Hors Yaoundé</Badge> : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Le dossier" />
            <CardBody>
              <DescList
                items={[
                  { label: "Personne concernée", value: a.concernedPerson },
                  { label: "Date de l'événement", value: dateFr(a.eventDate, { day: "numeric", month: "long", year: "numeric" }) },
                  { label: "Lieu", value: a.location },
                  { label: "Ancienneté à la date", value: `${years} an(s)` },
                  { label: "Montant selon le barème", value: fcfa(a.amountProposed) },
                  { label: "Montant accordé", value: a.amountApproved !== null ? fcfa(a.amountApproved) : "—" },
                  { label: "Décision", value: a.decidedAt ? `${dateTimeFr(a.decidedAt)} par ${row.decider ?? "—"}` : "En attente" },
                  { label: "Message", value: a.decisionNote },
                ]}
              />
              {a.description ? <p className="mt-5 rounded-xl bg-surface-2 p-4 text-sm whitespace-pre-line">{a.description}</p> : null}
              {files.length ? (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {files.map((f) => (
                    <li key={f.id}>
                      <a href={`/espace/fichiers/${f.id}`} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-surface-2">
                        <FileText className="size-4 text-accent-500" /> {f.fileName} <span className="text-xs text-muted">{Math.ceil(f.size / 1024)} Ko</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </CardBody>
          </Card>

          {dls.map(({ d, leaderFirst, leaderLast }) => (
            <Card key={d.id}>
              <CardHeader title={d.title} description={`${d.destination} · départ le ${dateFr(d.departureDate)} · budget ${fcfa(d.budget)}`} />
              <CardBody className="space-y-4 text-sm">
                <p className="flex items-start gap-2">
                  <Users className="mt-0.5 size-4 text-muted" />
                  <span>
                    <strong>Chef de délégation :</strong> {leaderFirst} {leaderLast}
                    <br />
                    {dlMembers.filter((x) => x.delegationId === d.id).map((x) => `${x.firstName} ${x.lastName}`).join(", ")}
                  </span>
                </p>
                {d.report ? (
                  <div className="rounded-xl bg-surface-2 p-4">
                    <p className="font-semibold">Compte rendu du {dateFr(d.reportedAt)}</p>
                    <p className="mt-1 whitespace-pre-line">{d.report}</p>
                    <p className="mt-2 text-xs text-muted">
                      Dépensé : {fcfa(d.amountSpent)} sur {fcfa(d.budget)}
                      {d.amountSpent !== null && d.amountSpent < d.budget ? ` · reliquat à reverser : ${fcfa(d.budget - d.amountSpent)}` : ""}
                    </p>
                  </div>
                ) : canProcess || user.memberId === d.leaderId ? (
                  <ReportForm delegationId={d.id} assistanceId={id} budget={d.budget} />
                ) : (
                  <p className="text-muted">Compte rendu attendu au retour de la délégation.</p>
                )}
              </CardBody>
            </Card>
          ))}
        </div>

        <div className="space-y-6">
          {canRead ? (
            <Card>
              <CardHeader title="Contrôle d'éligibilité" />
              <ul className="space-y-2.5 p-5 text-sm">
                {checks.map((c) => (
                  <li key={c.label} className="flex gap-2">
                    {c.ok ? <CheckCircle2 className="size-5 shrink-0 text-emerald-500" /> : <CircleAlert className="size-5 shrink-0 text-amber-500" />}
                    {c.label}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {canProcess && open ? (
            <Card>
              <CardHeader title="Décision du Bureau" actions={a.status === "SOUMIS" ? <InlineAction action={studyAssistanceAction} fields={{ id }}>Mettre en étude</InlineAction> : null} />
              <CardBody>
                <DecisionForm id={id} proposed={a.amountProposed ?? 0} />
              </CardBody>
            </Card>
          ) : null}

          {canRead && ["APPROUVE", "VERSE"].includes(a.status) ? (
            <Card>
              <CardHeader title="Paiement" />
              <CardBody className="space-y-3 text-sm">
                {orders.length ? (
                  orders.map((o) => (
                    <Link key={o.id} href={`/espace/finances/ordres/${o.id}`} className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 hover:bg-surface-2">
                      <span className="font-semibold">{o.number} · {fcfa(o.amount)}</span>
                      <StatusBadge status={o.status} label={ORDER_STATUS_LABELS[o.status]} />
                    </Link>
                  ))
                ) : hasPermission(user, "orders:create") ? (
                  <InlineAction action={orderFromAssistanceAction} fields={{ id }} variant="primary" size="md">
                    Créer l&apos;ordre de paiement
                  </InlineAction>
                ) : (
                  <p className="text-muted">Le Trésorier prépare l&apos;ordre de paiement.</p>
                )}
              </CardBody>
            </Card>
          ) : null}

          {canProcess && ["APPROUVE", "EN_ETUDE", "VERSE"].includes(a.status) ? (
            <Card>
              <CardHeader title="Solidarité" />
              <CardBody className="space-y-3">
                <Modal trigger="Constituer une délégation" title="Délégation officielle" description={`${maxDelegation} membres au maximum, chef compris (art. 13 RI).`} variant="outline" wide>
                  <DelegationForm assistanceId={id} members={memberOpts} max={maxDelegation} defaultTitle={`Délégation : ${ASSISTANCE_TYPE_LABELS[a.type].toLowerCase()} de ${m.firstName} ${m.lastName}`} destination={a.location ?? ""} today={todayIso()} />
                </Modal>
                {hasPermission(user, "campaigns:write") && a.type === "DECES_MEMBRE" && camps.length === 0 ? (
                  <InlineAction action={campaignFromAssistanceAction} fields={{ id, kind: "SPECIALE" }} variant="outline" size="md">
                    Ouvrir la contribution spéciale
                  </InlineAction>
                ) : null}
                {camps.map((c) => (
                  <Link key={c.id} href={`/espace/contributions/${c.id}`} className="block text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                    {c.title}
                  </Link>
                ))}
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
