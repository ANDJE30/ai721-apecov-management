import type { Metadata } from "next";
import Image from "next/image";
import { eq } from "drizzle-orm";
import { BadgeCheck, CircleAlert, ShieldX } from "lucide-react";
import { db } from "@/db";
import { members } from "@/db/schema";
import { standingOf } from "@/lib/standing";
import { CATEGORY_LABELS, STATUS_LABELS, dateTimeFr } from "@/lib/format";
import { rateLimit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";

export const metadata: Metadata = { title: "Vérification de carte de membre", robots: { index: false } };

export default async function VerifyCardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { ip } = await requestMeta();
  const allowed = await rateLimit(`verify:${ip}`, 30, 600);
  const member =
    allowed && /^[A-Za-z0-9_-]{20,64}$/.test(token)
      ? (
          await db
            .select({ id: members.id, firstName: members.firstName, lastName: members.lastName, matricule: members.matricule, category: members.category, status: members.status })
            .from(members)
            .where(eq(members.cardToken, token))
        )[0]
      : undefined;
  const standing = member ? await standingOf(member.id) : null;
  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <div className="card overflow-hidden">
        <div className="flex items-center gap-3 bg-brand-900 px-6 py-4 text-white">
          <Image src="/brand/logo.png" alt="" width={40} height={40} />
          <div>
            <p className="font-display font-extrabold">APECOV</p>
            <p className="text-xs text-brand-200">Vérification officielle d&apos;une carte de membre</p>
          </div>
        </div>
        <div className="p-6">
          {!allowed ? (
            <p className="flex gap-2 text-sm text-red-700"><CircleAlert className="size-5" /> Trop de vérifications. Réessayez dans quelques minutes.</p>
          ) : !member ? (
            <div className="text-center">
              <ShieldX className="mx-auto size-12 text-red-500" />
              <p className="mt-3 text-lg font-bold">Carte non reconnue</p>
              <p className="mt-1 text-sm text-muted">Ce QR code ne correspond à aucun membre. La carte peut être falsifiée ou révoquée.</p>
            </div>
          ) : (
            <div className="text-center">
              {member.status === "ACTIF" ? <BadgeCheck className="mx-auto size-12 text-emerald-500" /> : <CircleAlert className="mx-auto size-12 text-amber-500" />}
              <p className="mt-3 text-xl font-extrabold">
                {member.firstName} {member.lastName}
              </p>
              <p className="text-sm text-muted">Matricule {member.matricule}</p>
              <dl className="mt-6 grid grid-cols-2 gap-3 text-left text-sm">
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">Catégorie</dt>
                  <dd className="font-semibold">{CATEGORY_LABELS[member.category]}</dd>
                </div>
                <div className="rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">Statut</dt>
                  <dd className="font-semibold">{STATUS_LABELS[member.status]}</dd>
                </div>
                <div className="col-span-2 rounded-xl bg-surface-2 p-3">
                  <dt className="text-xs text-muted">Situation vis-à-vis de l&apos;association</dt>
                  <dd className={standing?.inGoodStanding ? "font-semibold text-emerald-700 dark:text-emerald-400" : "font-semibold text-amber-700 dark:text-amber-400"}>
                    {standing?.inGoodStanding ? "En règle" : "Pas en règle à ce jour"}
                  </dd>
                </div>
              </dl>
              <p className="mt-5 text-xs text-muted">Vérifié le {dateTimeFr(new Date())}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
