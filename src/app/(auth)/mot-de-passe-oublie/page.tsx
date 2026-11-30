import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPage() {
  return (
    <div>
      <div className="mb-4 inline-flex rounded-2xl bg-accent-50 p-3 text-accent-600 dark:bg-accent-900/40">
        <KeyRound className="size-7" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight">Mot de passe oublié</h1>
      <div className="mt-4 space-y-3 text-sm leading-6 text-muted">
        <p>
          Pour protéger les données des membres, aucun mot de passe n&apos;est envoyé par message. Contactez le Secrétaire général ou
          l&apos;administrateur de la plateforme.
        </p>
        <p>
          Après vérification de votre identité, il génère un lien de réinitialisation personnel, valable 24 heures et utilisable une
          seule fois, qu&apos;il vous transmet par WhatsApp ou SMS. Vous choisissez alors vous-même votre nouveau mot de passe.
        </p>
      </div>
      <ButtonLink href="/connexion" variant="outline" className="mt-6">
        Retour à la connexion
      </ButtonLink>
    </div>
  );
}
