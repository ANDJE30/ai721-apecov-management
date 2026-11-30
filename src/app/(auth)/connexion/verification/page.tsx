import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getPendingTwoFactor } from "@/lib/auth/dal";
import { TwoFactorForm } from "./two-factor-form";

export const metadata: Metadata = { title: "Double authentification", robots: { index: false } };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const pending = await getPendingTwoFactor();
  if (!pending) redirect("/connexion");
  const { suite } = await searchParams;
  return (
    <div>
      <div className="mb-4 inline-flex rounded-2xl bg-cyan-50 p-3 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300">
        <ShieldCheck className="size-7" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight">Vérification en deux étapes</h1>
      <p className="mt-2 text-sm text-muted">
        Saisissez le code à 6 chiffres affiché par votre application d&apos;authentification (Google Authenticator, Microsoft
        Authenticator, Aegis…), ou l&apos;un de vos codes de secours.
      </p>
      <TwoFactorForm suite={suite ?? ""} />
    </div>
  );
}
