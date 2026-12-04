import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Conditions générales d'utilisation",
  description: "Règles d'accès et d'utilisation du site et de l'espace de gestion de l'APECOV : comptes, obligations, propriété intellectuelle, responsabilité.",
  alternates: { canonical: "/conditions-generales" },
};

const UPDATED = "4 décembre 2026";

export default async function TermsPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Conditions générales d&apos;utilisation</h1>
      <p className="mt-2 text-sm text-muted">En vigueur au {UPDATED}</p>
      <div className="prose-apecov mt-8">
        <h2>1. Objet</h2>
        <p>
          Les présentes conditions fixent les règles d&apos;accès et d&apos;utilisation du site de l&apos;{s.association.acronym} : la vitrine publique et
          l&apos;espace de gestion réservé aux membres. Utiliser le site vaut acceptation de ces conditions.
        </p>
        <h2>2. Éditeur et hébergement</h2>
        <p>
          Éditeur : {s.association.name}, {s.association.address}, {s.association.city}. Directeur de la publication : le Président exécutif en
          exercice. Contact : {s.association.email}.
        </p>
        <p>Hébergement : Render (application) et Neon (base de données), serveurs situés à Francfort, Allemagne.</p>
        <p>Conception et réalisation de l&apos;application : AI721, « Per ardua, ad astra ».</p>
        <h2>3. Accès</h2>
        <p>
          La vitrine est libre d&apos;accès. L&apos;espace de gestion est réservé aux personnes dont le compte a été créé par le Secrétariat général ; chaque
          compte n&apos;ouvre que les fonctions attachées au rôle de son titulaire dans l&apos;association.
        </p>
        <h2>4. Compte personnel</h2>
        <ul>
          <li>Les identifiants sont personnels : ne les communiquez à personne, membres du Bureau compris.</li>
          <li>Le mot de passe provisoire doit être remplacé à la première connexion.</li>
          <li>
            La double authentification est obligatoire pour les fonctions désignées par l&apos;administrateur (par défaut : administrateur, Président,
            Vice-président, Trésorier) et recommandée pour tous les autres comptes.
          </li>
          <li>Toute utilisation suspecte de votre compte doit être signalée au Secrétariat général.</li>
          <li>Un compte peut être suspendu en cas de départ, de radiation ou d&apos;usage contraire aux présentes conditions.</li>
        </ul>
        <h2>5. Règles d&apos;usage</h2>
        <p>
          Il est interdit de tenter d&apos;accéder à des données qui ne vous sont pas destinées, de perturber le fonctionnement du site, d&apos;y déposer des
          contenus illicites, injurieux ou sans rapport avec l&apos;association, ou d&apos;envoyer des messages en masse par les formulaires. Les
          déclarations de paiement et les pièces jointes doivent être exactes : une fausse déclaration relève des sanctions prévues par le règlement
          intérieur.
        </p>
        <p>
          Une faille de sécurité découverte de bonne foi se signale selon la procédure de la page{" "}
          <Link href="/securite">Sécurité et signalement</Link> ; toute exploitation au-delà de la simple démonstration reste interdite.
        </p>
        <h2>6. Propriété intellectuelle</h2>
        <p>
          Le nom et le logo de l&apos;APECOV, les statuts, le règlement intérieur et les contenus publiés appartiennent à l&apos;association. Leur
          reproduction hors du cadre associatif nécessite l&apos;accord du Bureau exécutif.
        </p>
        <h2>7. Disponibilité</h2>
        <p>
          Le site est fourni sans garantie de disponibilité permanente. Sur l&apos;offre d&apos;hébergement gratuite, l&apos;application se met en veille
          après une période sans visite et la page suivante peut mettre environ une minute à s&apos;afficher. Des interruptions peuvent survenir pour
          maintenance.
        </p>
        <h2>8. Responsabilité</h2>
        <p>
          Les informations financières affichées sont tenues par la trésorerie et contrôlées par les commissaires aux comptes ; en cas de désaccord, les
          pièces originales et les décisions des organes statutaires font foi. L&apos;association ne répond pas des dommages causés par une utilisation
          non conforme du site ou par la divulgation d&apos;identifiants par leur titulaire.
        </p>
        <h2>9. Données personnelles et cookies</h2>
        <p>
          Le traitement des données et l&apos;usage des cookies sont décrits dans la <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
        <h2>10. Modification</h2>
        <p>Le Bureau exécutif peut modifier ces conditions ; la date d&apos;entrée en vigueur figure en tête de page.</p>
        <h2>11. Droit applicable</h2>
        <p>Les présentes conditions relèvent du droit camerounais. À défaut d&apos;accord amiable, les juridictions de Yaoundé sont compétentes.</p>
      </div>
    </div>
  );
}
