import { desc } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { contactMessages, events, membershipRequests, posts } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { redirect } from "next/navigation";
import { CATEGORY_LABELS, dateFr, dateTimeFr } from "@/lib/format";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/filters";
import { InlineAction } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { EventForm, PostForm } from "./comm-forms";
import { deleteEventAction, deletePostAction, markMessageReadAction, processRequestAction } from "./actions";

export const metadata = { title: "Communication" };

export default async function CommunicationPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const user = await requireUser();
  const content = hasPermission(user, "content:write");
  const requests = hasPermission(user, "requests:process");
  if (!content && !requests) redirect("/espace?refus=1");
  const { onglet = content ? "actualites" : "demandes" } = await searchParams;
  const [postRows, eventRows, reqRows, msgRows] = await Promise.all([
    db.select().from(posts).orderBy(desc(posts.createdAt)),
    db.select().from(events).orderBy(desc(events.startsAt)),
    db.select().from(membershipRequests).orderBy(desc(membershipRequests.createdAt)),
    db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)),
  ]);
  return (
    <>
      <PageHeader
        title="Communication"
        description="Actualités et agenda de la vitrine, demandes d'adhésion et messages reçus."
        actions={
          content ? (
            <>
              <Modal trigger={<><Plus className="size-4" /> Actualité</>} title="Nouvelle actualité" wide><PostForm /></Modal>
              <Modal trigger={<><Plus className="size-4" /> Événement</>} title="Nouvel événement" variant="outline"><EventForm /></Modal>
            </>
          ) : null
        }
      />
      <Tabs
        base="/espace/communication"
        active={onglet}
        tabs={[
          ...(content ? [{ key: "actualites", label: "Actualités", count: postRows.length }, { key: "agenda", label: "Agenda", count: eventRows.length }] : []),
          ...(requests
            ? [
                { key: "demandes", label: "Demandes d'adhésion", count: reqRows.filter((r) => r.status === "EN_ATTENTE").length },
                { key: "messages", label: "Messages", count: msgRows.filter((m) => !m.isRead).length },
              ]
            : []),
        ]}
      />
      {onglet === "actualites" && content ? (
        <Card>
          <ul className="divide-y divide-border">
            {postRows.length === 0 ? <li><EmptyState title="Aucune actualité" /></li> : null}
            {postRows.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-xs text-muted">{p.publishedAt ? `Publié le ${dateFr(p.publishedAt)}` : "Brouillon"} · {p.isPublic ? "vitrine publique" : "membres seulement"}</p>
                </div>
                {p.pinned ? <Badge tone="orange">Épinglé</Badge> : null}
                {p.publishedAt ? <Badge tone="green">En ligne</Badge> : <Badge>Brouillon</Badge>}
                <Modal trigger="Modifier" title="Modifier l'actualité" variant="ghost" size="sm" wide><PostForm post={p} /></Modal>
                <InlineAction action={deletePostAction} fields={{ id: p.id }} variant="ghost" confirm="Supprimer cette actualité ?">Supprimer</InlineAction>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {onglet === "agenda" && content ? (
        <Card>
          <ul className="divide-y divide-border">
            {eventRows.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{e.title}</p>
                  <p className="text-xs text-muted">{dateTimeFr(e.startsAt)} · {e.location}</p>
                </div>
                {e.isPublic ? <Badge tone="teal">Public</Badge> : <Badge>Interne</Badge>}
                <InlineAction action={deleteEventAction} fields={{ id: e.id }} variant="ghost" confirm="Supprimer cet événement ?">Supprimer</InlineAction>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {onglet === "demandes" && requests ? (
        <Card>
          <CardHeader title="Demandes reçues depuis la vitrine" description="Accepter crée automatiquement la fiche membre avec matricule et carte." />
          <ul className="divide-y divide-border">
            {reqRows.length === 0 ? <li><EmptyState title="Aucune demande" /></li> : null}
            {reqRows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.firstName} {r.lastName} <span className="text-xs font-normal text-muted">· {r.type === "READMISSION" ? "Réadmission" : "Adhésion"} · {CATEGORY_LABELS[r.category]}</span></p>
                  <p className="text-sm text-muted">{r.collegeFunction} · {r.phone}{r.email ? ` · ${r.email}` : ""}</p>
                  {r.message ? <p className="mt-1 text-sm italic">« {r.message} »</p> : null}
                  <p className="mt-1 text-xs text-muted">Reçue le {dateTimeFr(r.createdAt)}</p>
                </div>
                {r.status === "EN_ATTENTE" ? (
                  <div className="flex gap-1.5">
                    <InlineAction action={processRequestAction} fields={{ id: r.id, decision: "ACCEPTEE" }} variant="success" confirm="Accepter et inscrire ce membre ?">Accepter</InlineAction>
                    <InlineAction action={processRequestAction} fields={{ id: r.id, decision: "REFUSEE" }} confirm="Refuser cette demande ?">Refuser</InlineAction>
                  </div>
                ) : (
                  <StatusBadge status={r.status} label={r.status === "ACCEPTEE" ? "Acceptée" : "Refusée"} />
                )}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {onglet === "messages" && requests ? (
        <Card>
          <ul className="divide-y divide-border">
            {msgRows.length === 0 ? <li><EmptyState title="Aucun message" /></li> : null}
            {msgRows.map((m) => (
              <li key={m.id} className={`px-5 py-4 ${m.isRead ? "" : "bg-cyan-50/60 dark:bg-cyan-950/20"}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{m.subject}</p>
                    <p className="text-xs text-muted">{m.name} · {m.email ?? ""} {m.phone ?? ""} · {dateTimeFr(m.createdAt)}</p>
                    <p className="mt-2 text-sm whitespace-pre-line">{m.message}</p>
                  </div>
                  {!m.isRead ? <InlineAction action={markMessageReadAction} fields={{ id: m.id }}>Marquer lu</InlineAction> : null}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </>
  );
}
