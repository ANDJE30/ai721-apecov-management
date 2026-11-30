import type { Metadata } from "next";

export const metadata: Metadata = { title: "Confidentialité des données" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Confidentialité des données</h1>
      <div className="prose-apecov mt-8">
        <p>
          L&apos;APECOV traite les données personnelles de ses membres pour une seule finalité : gérer l&apos;association (adhésions, cotisations,
          assistances, réunions, élections). Le responsable du traitement est le Bureau exécutif, représenté par le Président exécutif.
        </p>
        <h2>Données collectées</h2>
        <ul>
          <li>identité, fonction au collège, date d&apos;entrée (calcul de l&apos;ancienneté) ;</li>
          <li>coordonnées téléphoniques et adresse e-mail ;</li>
          <li>membres de la famille déclarés pour l&apos;assistance (conjoint, enfants, parents) ;</li>
          <li>historique des cotisations, contributions, amendes et assistances ;</li>
          <li>journal de connexion et d&apos;actions (sécurité et traçabilité).</li>
        </ul>
        <h2>Qui y accède</h2>
        <p>
          Chaque membre voit ses propres données. Les membres du Bureau exécutif, les commissaires aux comptes et la commission de contrôle
          n&apos;accèdent qu&apos;aux informations nécessaires à leur fonction. Aucune donnée n&apos;est vendue ni transmise à des tiers.
        </p>
        <h2>Sécurité</h2>
        <p>
          Connexion chiffrée (HTTPS), mots de passe hachés avec Argon2id, double authentification disponible, verrouillage après cinq
          échecs, déconnexion automatique après trois heures d&apos;inactivité, journal d&apos;audit inaltérable depuis l&apos;interface.
        </p>
        <h2>Vos droits</h2>
        <p>
          Conformément à la législation camerounaise sur la protection des données personnelles, vous pouvez demander l&apos;accès, la
          rectification ou la suppression de vos données auprès du Secrétariat général. Les pièces comptables sont conservées pendant la
          durée exigée pour le contrôle des comptes.
        </p>
      </div>
    </div>
  );
}
