import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { Alert } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  if (await getCurrentUser()) redirect("/espace");
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Connexion à l&apos;espace APECOV</h1>
      <p className="mt-2 text-sm text-muted">Identifiants remis par le Secrétariat général.</p>
      <div className="mt-6 space-y-3">
        {sp.deconnecte ? <Alert tone="success">Vous êtes déconnecté. À bientôt.</Alert> : null}
        {sp.reinitialise ? <Alert tone="success">Mot de passe modifié. Connectez-vous avec le nouveau.</Alert> : null}
        {sp.suite ? <Alert tone="info">Connectez-vous pour accéder à cette page.</Alert> : null}
      </div>
      <LoginForm suite={sp.suite ?? ""} />
      <p className="mt-6 text-center text-sm text-muted">
        Mot de passe oublié ?{" "}
        <Link href="/mot-de-passe-oublie" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
          Que faire
        </Link>
      </p>
    </div>
  );
}
