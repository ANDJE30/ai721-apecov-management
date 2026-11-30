import Image from "next/image";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="contenu" className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Image src="/brand/logo.png" alt="" width={72} height={72} />
      <p className="mt-6 text-sm font-bold tracking-wide text-accent-600 uppercase">Erreur 404</p>
      <h1 className="mt-2 text-3xl font-extrabold">Page introuvable</h1>
      <p className="mt-2 max-w-md text-muted">L&apos;adresse saisie ne correspond à aucune page, ou la page a été déplacée.</p>
      <div className="mt-6 flex gap-3">
        <ButtonLink href="/">Accueil</ButtonLink>
        <ButtonLink href="/espace" variant="outline">Espace membre</ButtonLink>
      </div>
    </main>
  );
}
