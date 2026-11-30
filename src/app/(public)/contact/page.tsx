import type { Metadata } from "next";
import { Mail, MapPin } from "lucide-react";
import { ContactForm } from "@/components/public/public-forms";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Contact", description: "Écrire au Secrétariat général de l'APECOV : questions, dons, partenariats. Collège François-Xavier Vogt, Yaoundé.", alternates: { canonical: "/contact" } };

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Contact</h1>
        <p className="mt-3 text-muted">Une question sur l&apos;association, un don, un partenariat ? Le Secrétariat général lit chaque message.</p>
        <ul className="mt-8 space-y-4 text-sm">
          <li className="flex gap-3">
            <MapPin className="size-5 text-accent-500" />
            <span>
              {s.association.address}
              <br />
              {s.association.city}
            </span>
          </li>
          <li className="flex gap-3">
            <Mail className="size-5 text-accent-500" /> {s.association.email}
          </li>
        </ul>
      </div>
      <div className="card p-6 sm:p-8">
        <ContactForm />
      </div>
    </div>
  );
}
