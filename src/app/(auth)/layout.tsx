import Image from "next/image";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-900 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -top-32 -right-32 size-[28rem] rounded-full bg-accent-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 size-[30rem] rounded-full bg-teal-500/20 blur-3xl" />
        <Link href="/" className="relative inline-flex items-center gap-3">
          <Image src="/brand/logo.png" alt="" width={48} height={48} />
          <span className="font-display text-xl font-extrabold">APECOV</span>
        </Link>
        <div className="relative max-w-md">
          <p className="font-display text-3xl leading-snug font-extrabold">Une famille où on se connaît, une famille où l&apos;on s&apos;aime.</p>
          <p className="mt-4 text-brand-100">
            Espace de gestion de l&apos;Association du Personnel du Collège François-Xavier Vogt : cotisations, solidarité, réunions et
            archives.
          </p>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-brand-200">
          <ShieldCheck className="size-4" /> Connexion chiffrée, double authentification, journal d&apos;audit scellé.
        </p>
      </aside>
      <main id="contenu" className="flex flex-col px-4 py-8 sm:px-8">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
        <p className="text-center text-xs text-muted">
          <Link href="/" className="hover:underline">
            Retour au site public
          </Link>{" "}
          · <Link href="/confidentialite" className="hover:underline">Confidentialité</Link> ·{" "}
          <Link href="/securite" className="hover:underline">
            Sécurité
          </Link>
        </p>
        <p className="mt-1 text-center text-xs text-muted">Une application AI721 · « Per ardua, ad astra »</p>
      </main>
    </div>
  );
}
