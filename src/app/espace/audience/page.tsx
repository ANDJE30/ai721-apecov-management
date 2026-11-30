import Link from "next/link";
import { redirect } from "next/navigation";
import { and, count, countDistinct, desc, gte, isNotNull } from "drizzle-orm";
import { BarChart3, Eye, Smartphone, Users } from "lucide-react";
import { db } from "@/db";
import { pageViews } from "@/db/schema";
import { requireUser, hasPermission } from "@/lib/auth/dal";
import { num, todayIso } from "@/lib/format";
import { Alert, Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui/card";
import { BarChart, ProgressBar } from "@/components/ui/charts";

export const metadata = { title: "Audience" };

const PERIODS = [7, 30, 90] as const;
const DEVICE_LABELS: Record<string, string> = { MOBILE: "Téléphone", TABLETTE: "Tablette", ORDINATEUR: "Ordinateur" };

function shiftDay(iso: string, delta: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export default async function AudiencePage({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const user = await requireUser();
  if (!hasPermission(user, "reports:read") && !hasPermission(user, "content:write")) redirect("/espace?refus=1");
  const { jours } = await searchParams;
  const days = PERIODS.includes(Number(jours) as (typeof PERIODS)[number]) ? Number(jours) : 30;
  const today = todayIso();
  const from = shiftDay(today, -(days - 1));
  const where = gte(pageViews.day, from);

  const [[totals], perDay, topPages, referrers, devices] = await Promise.all([
    db.select({ views: count() }).from(pageViews).where(where),
    db
      .select({ day: pageViews.day, views: count(), visitors: countDistinct(pageViews.visitorHash) })
      .from(pageViews)
      .where(where)
      .groupBy(pageViews.day),
    db.select({ path: pageViews.path, views: count() }).from(pageViews).where(where).groupBy(pageViews.path).orderBy(desc(count())).limit(10),
    db
      .select({ host: pageViews.referrerHost, views: count() })
      .from(pageViews)
      .where(and(where, isNotNull(pageViews.referrerHost)))
      .groupBy(pageViews.referrerHost)
      .orderBy(desc(count()))
      .limit(8),
    db.select({ device: pageViews.device, views: count() }).from(pageViews).where(where).groupBy(pageViews.device),
  ]);
  const visitors = perDay.reduce((a, d) => a + Number(d.visitors), 0);
  const views = Number(totals.views);
  const mobile = Number(devices.find((d) => d.device === "MOBILE")?.views ?? 0);
  const series = Array.from({ length: days }, (_, i) => shiftDay(from, i));
  const step = days > 30 ? 7 : days > 7 ? 3 : 1;
  const chart = series.map((d, i) => {
    const row = perDay.find((r) => r.day === d);
    return { label: i % step === 0 ? `${d.slice(8)}/${d.slice(5, 7)}` : "", values: [Number(row?.views ?? 0), Number(row?.visitors ?? 0)] };
  });

  return (
    <>
      <PageHeader
        title="Audience de la vitrine"
        description="Pages vues des visiteurs qui ont accepté la mesure d'audience. Aucune adresse IP, aucun cookie traceur ; l'espace membre n'est jamais mesuré."
        actions={
          <div className="flex gap-1 rounded-xl bg-surface-2 p-1" role="group" aria-label="Période">
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={`?jours=${p}`}
                aria-current={p === days ? "true" : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${p === days ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"}`}
              >
                {p} jours
              </Link>
            ))}
          </div>
        }
      />
      {views === 0 ? (
        <Card>
          <EmptyState icon={<BarChart3 className="size-6" />} title="Aucune visite mesurée sur la période">
            Les visites apparaissent dès qu&apos;un visiteur accepte la mesure d&apos;audience dans le bandeau des cookies.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Pages vues" value={num(views)} icon={<Eye className="size-5" />} />
            <StatCard label="Visiteurs (par jour, cumulés)" value={num(visitors)} icon={<Users className="size-5" />} tone="teal" />
            <StatCard label="Pages par visiteur" value={visitors ? (views / visitors).toFixed(1).replace(".", ",") : "0"} icon={<BarChart3 className="size-5" />} tone="accent" />
            <StatCard label="Part du téléphone" value={`${views ? Math.round((mobile / views) * 100) : 0} %`} icon={<Smartphone className="size-5" />} tone="green" />
          </div>
          <Card className="mt-6">
            <CardHeader title="Évolution" description={`Du ${from.split("-").reverse().join("/")} au ${today.split("-").reverse().join("/")}`} />
            <CardBody>
              <BarChart data={chart} series={[{ name: "Pages vues", color: "#22337d" }, { name: "Visiteurs", color: "#1f929e" }]} />
            </CardBody>
          </Card>
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Pages les plus consultées" />
              <ul className="divide-y divide-border">
                {topPages.map((p) => (
                  <li key={p.path} className="px-5 py-3">
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <Link href={p.path} className="truncate font-medium hover:underline" target="_blank">{p.path}</Link>
                      <span className="tabular-nums">{num(Number(p.views))}</span>
                    </div>
                    <ProgressBar value={Number(p.views)} max={views} label={`Part des pages vues : ${p.path}`} />
                  </li>
                ))}
              </ul>
            </Card>
            <div className="space-y-6">
              <Card>
                <CardHeader title="Appareils" />
                <ul className="space-y-3 p-5 text-sm">
                  {devices.map((d) => (
                    <li key={d.device}>
                      <div className="mb-1 flex justify-between"><span>{DEVICE_LABELS[d.device]}</span><span className="tabular-nums">{num(Number(d.views))}</span></div>
                      <ProgressBar value={Number(d.views)} max={views} tone="bg-accent-600" label={`Part des pages vues : ${DEVICE_LABELS[d.device]}`} />
                    </li>
                  ))}
                </ul>
              </Card>
              <Card>
                <CardHeader title="Provenance" description="Sites d'où viennent les visiteurs" />
                <ul className="divide-y divide-border text-sm">
                  {referrers.length === 0 ? <li className="px-5 py-4 text-muted">Accès direct uniquement.</li> : null}
                  {referrers.map((r) => (
                    <li key={r.host} className="flex justify-between px-5 py-2.5"><span className="truncate">{r.host}</span><span className="tabular-nums">{num(Number(r.views))}</span></li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </>
      )}
      <Alert tone="info" className="mt-6">
        Les données sont supprimées automatiquement au bout de 13 mois. Un même visiteur revenu un autre jour est compté une seconde fois : l&apos;empreinte
        change chaque jour pour qu&apos;aucun parcours individuel ne puisse être reconstitué.
      </Alert>
    </>
  );
}
