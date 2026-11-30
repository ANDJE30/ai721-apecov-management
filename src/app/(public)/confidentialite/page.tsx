import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { ManageCookiesButton } from "@/components/public/manage-cookies";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Données personnelles traitées par l'APECOV, finalités, durées de conservation, cookies, mesure d'audience et droits des personnes.",
  alternates: { canonical: "/confidentialite" },
};

const UPDATED = "1er décembre 2026";

export default async function PrivacyPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Politique de confidentialité</h1>
      <p className="mt-2 text-sm text-muted">Mise à jour : {UPDATED}</p>
      <div className="prose-apecov mt-8">
        <h2>Responsable du traitement</h2>
        <p>
          {s.association.name} ({s.association.acronym}), {s.association.address}, {s.association.city}, représentée par son Président exécutif.
          Contact : {s.association.email}, ou le Secrétariat général au collège.
        </p>

        <h2>Données traitées et finalités</h2>
        <div className="not-prose overflow-x-auto rounded-xl border border-border">
          <table className="table-base">
            <thead>
              <tr>
                <th>Données</th>
                <th>Finalité</th>
                <th>Base</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>Identité, fonction au collège, date d&apos;entrée, contacts</td><td>Tenue du fichier des membres, calcul de l&apos;ancienneté</td><td>Adhésion (statuts)</td></tr>
              <tr><td>Ayants droit déclarés (conjoint, enfants, parents)</td><td>Assistance prévue aux articles 12 et 13 du règlement intérieur</td><td>Adhésion</td></tr>
              <tr><td>Cotisations, contributions, amendes, assistances</td><td>Gestion financière et contrôle des comptes</td><td>Adhésion, obligations comptables</td></tr>
              <tr><td>Pièces jointes des dossiers d&apos;assistance</td><td>Vérification du lien de parenté</td><td>Demande du membre</td></tr>
              <tr><td>Identifiant, mot de passe haché, journal des connexions</td><td>Sécurité des comptes, traçabilité des opérations</td><td>Intérêt légitime (sécurité)</td></tr>
              <tr><td>Demandes d&apos;adhésion et messages du formulaire de contact</td><td>Réponse à la demande</td><td>Consentement</td></tr>
              <tr><td>Pages vues de la vitrine, sans adresse IP</td><td>Mesure d&apos;audience</td><td>Consentement</td></tr>
            </tbody>
          </table>
        </div>

        <h2>Destinataires</h2>
        <p>
          Chaque membre voit ses propres données. Les membres du Bureau exécutif, les commissaires aux comptes et la commission de contrôle n&apos;accèdent
          qu&apos;aux informations utiles à leur fonction. Aucune donnée n&apos;est vendue, louée ni transmise à des fins commerciales.
        </p>
        <p>
          Sous-traitants techniques : Render (hébergement de l&apos;application, serveurs situés à Francfort, Allemagne) et Neon (base de données,
          Francfort). Ils n&apos;utilisent pas les données pour leur propre compte.
        </p>

        <h2>Durées de conservation</h2>
        <ul>
          <li>fiche membre et historique de cotisations : pendant l&apos;adhésion, puis le temps exigé par le droit comptable applicable (OHADA) pour les pièces financières ;</li>
          <li>dossiers d&apos;assistance et pièces jointes : jusqu&apos;à l&apos;approbation des comptes de l&apos;exercice par l&apos;Assemblée générale, puis archivage ;</li>
          <li>demandes d&apos;adhésion et messages de contact : le temps de leur traitement ;</li>
          <li>sessions de connexion : 24 heures au maximum, 3 heures sans activité ;</li>
          <li>mesure d&apos;audience : 13 mois, puis suppression automatique.</li>
        </ul>

        <h2 id="cookies" className="scroll-mt-24">Cookies</h2>
        <p>Le site n&apos;utilise aucun cookie publicitaire ni cookie déposé par un tiers.</p>
        <div className="not-prose overflow-x-auto rounded-xl border border-border">
          <table className="table-base">
            <thead>
              <tr>
                <th>Cookie</th>
                <th>Rôle</th>
                <th>Durée</th>
                <th>Accord requis</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>__Host-apecov_session</td><td>Maintenir la connexion à l&apos;espace membre</td><td>24 h</td><td>Non (nécessaire)</td></tr>
              <tr><td>apecov_theme</td><td>Mémoriser le mode clair ou sombre</td><td>12 mois</td><td>Non (choix de l&apos;utilisateur)</td></tr>
              <tr><td>apecov_consent</td><td>Mémoriser votre choix sur la mesure d&apos;audience</td><td>6 mois</td><td>Non (nécessaire)</td></tr>
            </tbody>
          </table>
        </div>
        <h3>Mesure d&apos;audience</h3>
        <p>
          Si vous l&apos;acceptez, chaque page vue de la vitrine est comptée avec la date, l&apos;adresse de la page, le site d&apos;où vous venez et le type
          d&apos;appareil. Aucun cookie n&apos;est déposé pour cela et aucune adresse IP n&apos;est enregistrée : une empreinte calculée chaque jour, impossible
          à relier d&apos;un jour à l&apos;autre, sert seulement à compter les visiteurs distincts. L&apos;espace membre n&apos;est jamais mesuré.
        </p>
        <div className="my-3 flex flex-wrap items-center gap-2">
          <span>Vous pouvez changer d&apos;avis à tout moment :</span>
          <ManageCookiesButton className="font-semibold text-brand-700 underline dark:text-brand-300" />
        </div>

        <h2>Sécurité</h2>
        <p>
          Connexion chiffrée (HTTPS), mots de passe hachés avec Argon2id, double authentification disponible, verrouillage après cinq échecs, contrôle des
          droits sur chaque page et journal d&apos;audit des opérations sensibles.
        </p>

        <h2>Vos droits</h2>
        <p>
          Conformément à la législation camerounaise sur la protection des données personnelles, vous pouvez demander l&apos;accès à vos données, leur
          rectification, leur effacement lorsqu&apos;aucune obligation de conservation ne s&apos;y oppose, et retirer votre consentement. Adressez votre
          demande au Secrétariat général ou à {s.association.email} ; une réponse vous est donnée dans un délai d&apos;un mois.
        </p>
        <p>
          Voir aussi les <Link href="/conditions-generales">conditions générales d&apos;utilisation</Link>.
        </p>
      </div>
    </div>
  );
}
