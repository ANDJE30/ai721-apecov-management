import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { MembershipForm } from "@/components/public/public-forms";

export const metadata: Metadata = { title: "Adhérer", description: "Demande d'adhésion ou de réadmission à l'APECOV en ligne, ouverte à tout le personnel du Collège Vogt.", alternates: { canonical: "/adhesion" } };

export default function AdhesionPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Adhérer à l&apos;APECOV</h1>
        <p className="mt-3 text-muted">
          L&apos;adhésion est libre (article 6 des statuts). Une réadmission fait l&apos;objet d&apos;une demande écrite adressée au Bureau
          exécutif (article 7) : ce formulaire en tient lieu.
        </p>
        <ol className="mt-8 space-y-5">
          {[
            ["Vous déposez la demande", "Le Secrétariat général est averti immédiatement."],
            ["Le Bureau exécutif l'examine", "Il vous appelle pour confirmer votre fonction au collège."],
            ["Vous recevez vos accès", "Matricule, carte de membre numérique et espace personnel."],
          ].map(([t, d]) => (
            <li key={t} className="flex gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal-500" />
              <div>
                <p className="font-semibold">{t}</p>
                <p className="text-sm text-muted">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="card p-6 sm:p-8">
        <MembershipForm />
      </div>
    </div>
  );
}
