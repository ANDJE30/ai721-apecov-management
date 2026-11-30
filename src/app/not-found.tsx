import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BookOpenText, CalendarDays, Home, Mail, Newspaper, UserRound } from "lucide-react";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false } };

const LINKS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/statuts", label: "Statuts", icon: BookOpenText },
  { href: "/reglement-interieur", label: "Règlement intérieur", icon: BookOpenText },
  { href: "/actualites", label: "Actualités", icon: Newspaper },
  { href: "/a-propos", label: "L'association", icon: CalendarDays },
  { href: "/contact", label: "Contact", icon: Mail },
];

export default function NotFound() {
  return (
    <main id="contenu" className="flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-16 text-center">
      <Link href="/">
        <Image src="/brand/logo.png" alt="APECOV, retour à l'accueil" width={88} height={88} priority />
      </Link>
      <p className="mt-6 text-sm font-bold tracking-wide text-accent-700 uppercase dark:text-accent-300">Erreur 404</p>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Cette page n&apos;existe pas</h1>
      <p className="mt-3 max-w-md text-muted">
        Le lien est peut-être ancien ou mal recopié. Voici les pages les plus consultées de l&apos;APECOV :
      </p>
      <ul className="mt-8 grid w-full max-w-lg grid-cols-2 gap-3 sm:grid-cols-3">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="card flex h-full flex-col items-center gap-2 p-4 text-sm font-semibold hover:border-brand-300">
              <l.icon className="size-5 text-accent-600" aria-hidden />
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/connexion" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
        <UserRound className="size-4" aria-hidden /> Accéder à l&apos;espace membre
      </Link>
    </main>
  );
}
