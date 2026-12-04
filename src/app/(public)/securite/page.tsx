import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Sécurité et signalement de failles",
  description: "Mesures de protection du site de l'APECOV et marche à suivre pour signaler une faille de sécurité de bonne foi.",
  alternates: { canonical: "/securite" },
};

const UPDATED = "4 décembre 2026";

export default async function SecurityPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Sécurité et signalement de failles</h1>
      <p className="mt-2 text-sm text-muted">Mise à jour : {UPDATED}</p>
      <div className="prose-apecov mt-8">
        <h2>Ce qui protège vos données</h2>
        <ul>
          <li>Connexion chiffrée de bout en bout (HTTPS imposé, HSTS) et cookies de session inaccessibles aux scripts.</li>
          <li>Mots de passe hachés avec Argon2id ; jamais stockés ni transmis en clair.</li>
          <li>
            Double authentification obligatoire pour les fonctions qui engagent l&apos;association (administrateur, Président, Vice-président, Trésorier),
            avec codes à usage unique non réutilisables.
          </li>
          <li>Blocage automatique après cinq échecs de connexion, identique que l&apos;adresse existe ou non.</li>
          <li>Chaque utilisateur ne voit que les fonctions et les données de son rôle ; les accès sont vérifiés côté serveur.</li>
          <li>Journal d&apos;audit scellé : chaque entrée est chaînée à la précédente par une empreinte, toute modification est détectée.</li>
          <li>Fichiers envoyés contrôlés : type réel, taille, refus des PDF à code actif et des documents à macros.</li>
          <li>Politique de sécurité du contenu stricte contre l&apos;injection de scripts, protection contre l&apos;affichage dans un cadre tiers.</li>
        </ul>
        <h2>Signaler une faille</h2>
        <p>
          Vous pensez avoir trouvé une faille ? Écrivez à <a href={`mailto:${s.association.email}?subject=Signalement%20de%20s%C3%A9curit%C3%A9`}>{s.association.email}</a>{" "}
          avec l&apos;objet « Signalement de sécurité ». Décrivez la page concernée, les étapes pour reproduire le problème et son effet. Une réponse
          est donnée sous sept jours.
        </p>
        <h2>Règles de bonne foi</h2>
        <ul>
          <li>N&apos;accédez pas aux données d&apos;autrui au-delà de ce qui est nécessaire pour démontrer le problème, et ne les conservez pas.</li>
          <li>Ne perturbez pas le service : pas de test de déni de service, pas d&apos;envoi automatisé massif, pas d&apos;hameçonnage des membres.</li>
          <li>Laissez à l&apos;association le temps de corriger avant toute publication.</li>
        </ul>
        <p>
          Un signalement fait dans ce cadre ne donnera lieu à aucune poursuite de la part de l&apos;association. Les règles d&apos;usage du site figurent
          dans les <Link href="/conditions-generales">conditions générales d&apos;utilisation</Link> et le traitement des données dans la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </div>
    </div>
  );
}
