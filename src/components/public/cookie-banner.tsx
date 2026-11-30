import Link from "next/link";
import { Cookie } from "lucide-react";
import { acceptAudience, refuseAudience } from "@/app/actions/consent";

/**
 * Bandeau de consentement : un seul usage facultatif (mesure d'audience), refus aussi simple que
 * l'acceptation, rien n'est mesuré tant que le visiteur n'a pas accepté. Fonctionne sans JavaScript.
 */
export function CookieBanner() {
  return (
    <section
      role="region"
      aria-label="Consentement aux cookies"
      className="no-print fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-pop)] sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Cookie className="hidden size-8 shrink-0 text-accent-600 sm:block" aria-hidden />
        <p className="flex-1 text-sm text-text">
          Le site utilise des cookies nécessaires à son fonctionnement (session, thème). Avec votre accord, il mesure aussi
          l&apos;audience de la vitrine, sans cookie publicitaire ni partage avec un tiers.{" "}
          <Link href="/confidentialite#cookies" className="font-semibold text-brand-700 underline dark:text-brand-300">
            En savoir plus
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <form action={refuseAudience}>
            <button type="submit" className="h-10 rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold text-text hover:bg-surface-2">
              Refuser
            </button>
          </form>
          <form action={acceptAudience}>
            <button type="submit" className="h-10 rounded-xl border border-brand-800 bg-brand-800 px-4 text-sm font-semibold text-white hover:bg-brand-700">
              Accepter
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
