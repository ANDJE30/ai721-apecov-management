import type { Metadata } from "next";
import { LegalDoc } from "@/components/public/legal-doc";
import { getLegal } from "@/lib/public-data";

export const metadata: Metadata = {
  title: "Statuts",
  description: "Statuts de l'APECOV adoptés en Assemblée générale au Collège Vogt le 22 janvier 2020.", alternates: { canonical: "/statuts" } };

export default async function StatutsPage() {
  const articles = await getLegal("STATUTS");
  return (
    <LegalDoc
      title="Statuts de l'APECOV"
      intro="Adoptés à Vogt en Assemblée générale le 22 janvier 2020. Ils fixent le but, les membres, les organes et les ressources de l'Association du Personnel du Collège Vogt."
      articles={articles}
    />
  );
}
