import type { Metadata } from "next";
import { Crown, Star, UserRound } from "lucide-react";
import { getCurrentBureau } from "@/lib/public-data";
import { dateFr, POSITION_LABELS } from "@/lib/format";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "L'association",
  description: "Présentation de l'APECOV : but, catégories de membres, organes, Bureau exécutif et équipes mobiles d'intervention.", alternates: { canonical: "/a-propos" } };

export default async function AboutPage() {
  const bureau = await getCurrentBureau();
  const mandate = bureau.find((b) => b.position === "PRESIDENT");
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="text-sm font-bold tracking-wide text-accent-600 uppercase">Présentation</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">L&apos;Association du Personnel du Collège Vogt</h1>
        <p className="mt-4 text-lg leading-8 text-muted">
          L&apos;A.PE.CO.V. regroupe le personnel du Collège François-Xavier Vogt de Yaoundé. Sa devise, « Ora et Labora », reprend celle du
          collège ; son logo associe la flamme vogtoise, le diamant marqué VOGT et deux branches de laurier.
        </p>
      </header>

      <section className="mt-14">
        <h2 className="text-2xl font-extrabold tracking-tight">Trois catégories de membres</h2>
        <p className="mt-2 max-w-3xl text-muted">Article 6 des statuts : l&apos;adhésion est libre et ouverte à tout le personnel du collège, sans exclusive.</p>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Crown,
              t: "Membres d'honneur",
              d: "Désignés par le Président pour la durée du mandat, après consultation du Président d'honneur et avis favorable du BEX. Ils participent aux activités sur invitation et bénéficient d'une assistance physique, morale et spirituelle.",
            },
            { icon: UserRound, t: "Membres ordinaires", d: "Personnels du collège à jour de leurs cotisations mensuelles. Ils votent en Assemblée générale et reçoivent l'assistance prévue par le règlement intérieur." },
            { icon: Star, t: "Sympathisants", d: "Personnes proches de la Famille vogtoise qui soutiennent l'association et prennent part aux contributions volontaires." },
          ].map((c) => (
            <div key={c.t} className="card p-6">
              <c.icon className="size-6 text-accent-500" />
              <h3 className="mt-3 text-lg font-bold">{c.t}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{c.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="bureau" className="mt-16 scroll-mt-24">
        <h2 className="text-2xl font-extrabold tracking-tight">Bureau exécutif et organes de contrôle</h2>
        <p className="mt-2 max-w-3xl text-muted">
          Mandat de deux ans renouvelable (article 2 du règlement intérieur)
          {mandate ? `, en cours depuis le ${dateFr(mandate.startDate, { day: "numeric", month: "long", year: "numeric" })}` : ""}.
        </p>
        {bureau.length === 0 ? (
          <p className="mt-6 text-muted">La composition du Bureau sera publiée après son enregistrement par le Secrétariat général.</p>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-surface">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Fonction</th>
                  <th>Titulaire</th>
                  <th className="hidden sm:table-cell">Fin de mandat</th>
                </tr>
              </thead>
              <tbody>
                {bureau.map((b) => (
                  <tr key={b.id}>
                    <td className="font-semibold">{b.title || POSITION_LABELS[b.position]}</td>
                    <td>
                      {b.firstName} {b.lastName}
                    </td>
                    <td className="hidden text-muted sm:table-cell">{dateFr(b.endDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-16 grid gap-8 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-xl font-extrabold">Équipes mobiles d&apos;intervention (EMI)</h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Les membres de l&apos;Assemblée générale sont répartis en EMI. Chaque équipe, animée par un capitaine et un vice-capitaine,
            représente l&apos;association dans les missions que lui confie le Bureau exécutif et rédige un compte rendu après chaque
            intervention.
          </p>
        </div>
        <div className="card p-6">
          <h2 className="text-xl font-extrabold">Transparence financière</h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Tout décaissement passe par un ordre de paiement signé par les membres habilités du Bureau et par l&apos;O.D. du Principal. Les
            deux commissaires aux comptes peuvent contrôler la caisse à tout moment et publient un rapport chaque trimestre.
          </p>
        </div>
      </section>

      <div className="mt-14 flex flex-wrap gap-3">
        <ButtonLink href="/statuts">Lire les statuts</ButtonLink>
        <ButtonLink href="/reglement-interieur" variant="outline">
          Lire le règlement intérieur
        </ButtonLink>
      </div>
    </div>
  );
}
