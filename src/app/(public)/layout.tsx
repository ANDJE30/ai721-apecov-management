import Link from "next/link";
import { cookies } from "next/headers";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { ButtonLink } from "@/components/ui/button";
import { MobileNav } from "@/components/public/mobile-nav";
import { NavLinks } from "@/components/public/nav-links";
import { getSettings } from "@/lib/settings";
import { CONSENT_COOKIE, parseConsent } from "@/lib/consent";
import { CookieBanner } from "@/components/public/cookie-banner";
import { AudienceTracker } from "@/components/public/audience-tracker";
import { ManageCookiesButton } from "@/components/public/manage-cookies";

const LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/a-propos", label: "L'association" },
  { href: "/statuts", label: "Statuts" },
  { href: "/reglement-interieur", label: "Règlement intérieur" },
  { href: "/actualites", label: "Actualités" },
  { href: "/adhesion", label: "Adhérer" },
  { href: "/contact", label: "Contact" },
];

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [s, jar] = await Promise.all([getSettings(), cookies()]);
  const consent = parseConsent(jar.get(CONSENT_COOKIE)?.value);
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6" aria-label="Navigation principale">
          <Logo />
          <NavLinks links={LINKS} />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <ButtonLink href="/connexion" size="sm" variant="outline" className="hidden sm:inline-flex">
              Espace membre
            </ButtonLink>
            <MobileNav links={LINKS} />
          </div>
        </nav>
      </header>
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-border bg-brand-950 text-brand-100">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="font-display text-xl font-extrabold text-white">{s.association.acronym}</p>
            <p className="mt-1 text-sm">{s.association.name}</p>
            <p className="mt-4 font-display text-lg text-accent-300 italic">« {s.association.motto} »</p>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-white uppercase">Liens</p>
            <ul className="mt-3 space-y-2 text-sm">
              {LINKS.slice(1).map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/confidentialite" className="hover:text-white">
                  Politique de confidentialité
                </Link>
              </li>
              <li>
                <Link href="/conditions-generales" className="hover:text-white">
                  Conditions générales d&apos;utilisation
                </Link>
              </li>
              <li>
                <Link href="/securite" className="hover:text-white">
                  Sécurité et signalement
                </Link>
              </li>
              <li>
                <ManageCookiesButton className="text-left hover:text-white" />
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-white uppercase">Contact</p>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                <span>
                  {s.association.address}
                  <br />
                  {s.association.city}
                </span>
              </li>
              {s.association.phone ? (
                <li className="flex gap-2">
                  <Phone className="mt-0.5 size-4 shrink-0" /> {s.association.phone}
                </li>
              ) : null}
              <li className="flex gap-2">
                <Mail className="mt-0.5 size-4 shrink-0" /> {s.association.email}
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 text-xs text-brand-300 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>© {new Date().getFullYear()} {s.association.acronym}. Statuts adoptés en Assemblée générale le 22 janvier 2020 au Collège Vogt.</p>
            <p>
              Une application <span className="font-semibold text-brand-100">AI721</span> · <span className="italic">« Per ardua, ad astra »</span>
            </p>
          </div>
        </div>
      </footer>
      {consent === null ? <CookieBanner /> : null}
      {consent === "accepte" ? <AudienceTracker /> : null}
    </>
  );
}
