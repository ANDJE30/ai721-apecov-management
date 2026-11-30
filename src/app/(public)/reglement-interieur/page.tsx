import type { Metadata } from "next";
import { LegalDoc } from "@/components/public/legal-doc";
import { getLegal } from "@/lib/public-data";

export const metadata: Metadata = {
  title: "Règlement intérieur",
  description: "Règlement intérieur de l'APECOV : attributions du Bureau exécutif, assistance aux membres, contributions et sanctions.", alternates: { canonical: "/reglement-interieur" } };

export default async function ReglementPage() {
  const articles = await getLegal("REGLEMENT");
  return (
    <LegalDoc
      title="Règlement intérieur"
      intro="Il précise les attributions de chaque membre du Bureau exécutif, la procédure d'assistance en 48 heures ouvrables, les contributions volontaires et spéciales, la prime de bonne séparation et les sanctions."
      articles={articles}
    />
  );
}
