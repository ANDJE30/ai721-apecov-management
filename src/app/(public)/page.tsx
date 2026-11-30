import type { Metadata } from "next";
import { headers } from "next/headers";
import { appUrl } from "@/lib/app-url";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Clock3,
  HandHeart,
  Landmark,
  Scale,
  ShieldCheck,
  Users,
  UsersRound,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentBureau, getPublicPosts, getPublicStats, getUpcomingPublicEvents } from "@/lib/public-data";
import { dateFr, fmtDate, longDateFr, POSITION_LABELS } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: { absolute: "APECOV · Association du Personnel du Collège Vogt, Yaoundé" },
  description:
    "L'APECOV réunit le personnel du Collège François-Xavier Vogt de Yaoundé : statuts, règlement intérieur, solidarité entre membres, actualités et adhésion en ligne.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [settings, stats, bureau, posts, events] = await Promise.all([
    getSettings(),
    getPublicStats(),
    getCurrentBureau(),
    getPublicPosts(3),
    getUpcomingPublicEvents(4),
  ]);
  const bex = bureau.filter((b) =>
    ["PRESIDENT", "VICE_PRESIDENT", "SECRETAIRE_GENERAL", "SECRETAIRE_ADJOINT", "TRESORIER"].includes(b.position),
  );

  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const base = appUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.association.name,
    alternateName: settings.association.acronym,
    url: base,
    logo: `${base}/brand/logo-512.png`,
    slogan: settings.association.motto,
    email: settings.association.email,
    address: { "@type": "PostalAddress", streetAddress: settings.association.address, addressLocality: "Yaoundé", addressCountry: "CM" },
  };

  return (
    <>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {/* Bandeau d'accueil */}
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div className="pointer-events-none absolute -top-40 right-[-10rem] size-[36rem] rounded-full bg-accent-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-[-14rem] left-[-8rem] size-[32rem] rounded-full bg-teal-500/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-accent-200 uppercase ring-1 ring-white/15">
              Collège François-Xavier Vogt · Yaoundé
            </p>
            <h1 className="mt-5 text-4xl leading-[1.1] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Association du Personnel <span className="text-accent-400">du Collège Vogt</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-brand-100">{settings.association.slogan}</p>
            <p className="mt-2 max-w-xl text-brand-200">
              Enseignants, administratifs et personnel d&apos;appui se cotisent chaque mois pour s&apos;assister aux naissances, aux
              mariages et dans le deuil.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/adhesion" variant="accent" size="lg">
                Demander mon adhésion <ArrowRight className="size-5" />
              </ButtonLink>
              <Link href="/statuts" className="inline-flex items-center gap-2 px-2 text-sm font-semibold text-brand-100 underline-offset-4 hover:text-white hover:underline">
                <BookOpenText className="size-4" aria-hidden /> ou lire d&apos;abord les statuts
              </Link>
            </div>
          </div>
          <div className="relative mx-auto hidden w-full max-w-sm lg:block">
            <div className="absolute inset-6 rounded-full bg-white/10 blur-2xl" />
            <Image src="/brand/logo-512.png" alt="Logo de l'APECOV : flamme, diamant VOGT et devise Ora et Labora" width={420} height={420} sizes="(min-width: 1024px) 384px, 0px" priority className="relative drop-shadow-2xl" />
            <p className="mt-4 text-center font-display text-2xl text-accent-200 italic">« {settings.association.motto} »</p>
          </div>
        </div>
      </section>

      {/* Chiffres */}
      <section className="relative z-10 mx-auto -mt-10 max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { icon: Users, value: stats.active, label: "membres actifs" },
            { icon: Landmark, value: 4, label: "organes statutaires" },
            { icon: UsersRound, value: stats.teams, label: "équipes mobiles (EMI)" },
            { icon: Clock3, value: "48 h", label: "pour répondre à un sinistre" },
          ].map((s) => (
            <div key={s.label} className="card flex items-center gap-3 p-4 sm:p-5">
              <div className="rounded-xl bg-accent-50 p-2.5 text-accent-600 dark:bg-accent-900/40 dark:text-accent-300">
                <s.icon className="size-5" />
              </div>
              <div>
                <p className="text-2xl font-extrabold tabular-nums">{s.value}</p>
                <p className="text-xs text-muted sm:text-sm">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* But et objectifs */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <p className="text-sm font-bold tracking-wide text-accent-600 uppercase">Article 4 des statuts</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Notre but</h2>
            <p className="mt-4 text-lg leading-8 text-muted">
              Promouvoir l&apos;unité du personnel du collège pour une action éducative plus efficace, œuvrer à son épanouissement
              spirituel et professionnel, et agir pour le bien-être de chaque membre.
            </p>
            <Link href="/a-propos" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              Découvrir l&apos;association <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div>
            <p className="text-sm font-bold tracking-wide text-accent-600 uppercase">Article 5 des statuts</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Nos objectifs</h2>
            <ol className="mt-5 space-y-4">
              {[
                "Faire régner un climat d'entente et de solidarité entre tous les membres.",
                "Faire rayonner la flamme vogtoise au Cameroun et à l'étranger.",
                "Bâtir une véritable Famille vogtoise.",
              ].map((o, i) => (
                <li key={o} className="flex gap-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-800 font-bold text-white">{i + 1}</span>
                  <p className="pt-1.5 text-text">{o}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Organes */}
      <section className="border-y border-border bg-surface py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-bold tracking-wide text-accent-600 uppercase">Article 8 des statuts</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Quatre organes, des rôles séparés</h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Users,
                title: "Assemblée générale",
                text: "Organe suprême, elle réunit les membres en règle. Le Principal du Collège Vogt en est le Président d'honneur.",
              },
              {
                icon: Landmark,
                title: "Bureau exécutif",
                text: "Président, vice-président, secrétaire général et adjoint, trésorier. Il se réunit au moins une fois par mois ; mandat de deux ans renouvelable.",
              },
              {
                icon: Scale,
                title: "Commissariat aux comptes",
                text: "Deux commissaires extérieurs au Bureau, avec droit de contrôle inopiné et rapport trimestriel en trois exemplaires.",
              },
              {
                icon: ShieldCheck,
                title: "Commission de contrôle",
                text: "Elle veille au respect des textes. Son fonctionnement est fixé par le règlement intérieur.",
              },
            ].map((o) => (
              <div key={o.title} className="rounded-2xl border border-border bg-bg p-6">
                <div className="inline-flex rounded-xl bg-brand-800 p-2.5 text-white">
                  <o.icon className="size-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold">{o.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{o.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Solidarité */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="text-sm font-bold tracking-wide text-accent-600 uppercase">Articles 11 à 14 du règlement intérieur</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight">La solidarité, en pratique</h2>
            <p className="mt-4 text-muted">
              Un membre en règle reçoit une assistance morale et matérielle dont le montant suit son ancienneté. Le dossier tient en deux
              pièces : une pièce officielle attestant du lien de parenté et une demande manuscrite non timbrée.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { t: "Deuil", d: "Assistance financière et morale ; délégation officielle de 5 membres au plus pour les obsèques hors de Yaoundé." },
              { t: "Naissance", d: "Félicitations de l'Association au couple pour les enfants nés au foyer ou juridiquement reconnus." },
              { t: "Mariage ou ordination", d: "Accordé une seule fois, avec une délégation de 2 à 3 membres aux frais de l'Association." },
              { t: "Départ du collège", d: "Après 10 ans d'ancienneté ininterrompue, prime de bonne séparation par main levée de 2 000 à 3 000 F CFA par membre." },
            ].map((x) => (
              <div key={x.t} className="card p-5">
                <HandHeart className="size-5 text-accent-500" />
                <h3 className="mt-3 font-bold">{x.t}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{x.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bureau exécutif */}
      {bex.length ? (
        <section className="border-y border-border bg-surface py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-bold tracking-wide text-accent-600 uppercase">Mandat en cours</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Le Bureau exécutif</h2>
              </div>
              <Link href="/a-propos#bureau" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                Toutes les fonctions
              </Link>
            </div>
            <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {bex.map((b) => (
                <li key={b.id} className="rounded-2xl border border-border bg-bg p-5 text-center">
                  <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-brand-700 to-teal-500 text-lg font-bold text-white">
                    {b.firstName.charAt(0)}
                    {b.lastName.charAt(0)}
                  </div>
                  <p className="mt-3 text-sm font-bold">
                    {b.firstName} {b.lastName}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{POSITION_LABELS[b.position]}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Actualités et agenda */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <div className="flex items-end justify-between">
              <h2 className="text-3xl font-extrabold tracking-tight">Actualités</h2>
              <Link href="/actualites" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                Toutes les actualités
              </Link>
            </div>
            <div className="mt-6 space-y-4">
              {posts.length === 0 ? <p className="text-muted">Aucune actualité publiée pour le moment.</p> : null}
              {posts.map((p) => (
                <Link key={p.id} href={`/actualites/${p.slug}`} className="card group block p-5 transition hover:border-brand-300">
                  <p className="text-xs font-semibold text-accent-600">{dateFr(p.publishedAt, { day: "numeric", month: "long", year: "numeric" })}</p>
                  <h3 className="mt-1 text-lg font-bold group-hover:text-brand-700 dark:group-hover:text-brand-300">{p.title}</h3>
                  {p.excerpt ? <p className="mt-1.5 text-sm text-muted">{p.excerpt}</p> : null}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">Agenda</h2>
            <ul className="mt-6 space-y-3">
              {events.length === 0 ? <li className="text-muted">Aucun événement public programmé.</li> : null}
              {events.map((e) => (
                <li key={e.id} className="card flex gap-4 p-4">
                  <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-800 py-2 text-white">
                    <span className="text-xl leading-none font-extrabold">{fmtDate(e.startsAt, { day: "2-digit" })}</span>
                    <span className="text-[11px] uppercase">{fmtDate(e.startsAt, { month: "short" }).replace(".", "")}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold">{e.title}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                      <CalendarDays className="size-3.5" /> {longDateFr(e.startsAt)}
                    </p>
                    {e.location ? <p className="text-xs text-muted">{e.location}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Appel à l'adhésion */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent-600 to-accent-800 px-6 py-12 text-white sm:px-12">
          <div className="pointer-events-none absolute -right-16 -bottom-24 size-72 rounded-full bg-white/10" />
          <h2 className="text-3xl font-extrabold tracking-tight">Vous travaillez au Collège Vogt ?</h2>
          <p className="mt-3 max-w-2xl text-accent-50">
            L&apos;adhésion est libre et ouverte à tout le personnel, sans exclusive (article 6 des statuts). Déposez votre demande en
            ligne : le Bureau exécutif vous recontacte.
          </p>
          <ButtonLink href="/adhesion" size="lg" variant="white" className="mt-6 text-accent-800">
            Demander mon adhésion <ArrowRight className="size-5" />
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
