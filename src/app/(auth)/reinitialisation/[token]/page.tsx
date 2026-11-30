import type { Metadata } from "next";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { passwordResetTokens } from "@/db/schema";
import { sha256 } from "@/lib/crypto";
import { Alert } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid =
    /^[A-Za-z0-9_-]{20,100}$/.test(token) &&
    (
      await db
        .select({ id: passwordResetTokens.id })
        .from(passwordResetTokens)
        .where(and(eq(passwordResetTokens.id, sha256(token)), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, new Date())))
    ).length > 0;
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Choisir un nouveau mot de passe</h1>
      {valid ? (
        <>
          <p className="mt-2 text-sm text-muted">10 caractères minimum, avec au moins trois types parmi : minuscules, majuscules, chiffres, symboles.</p>
          <ResetForm token={token} />
        </>
      ) : (
        <>
          <Alert tone="danger" className="mt-6" title="Lien inutilisable">
            Ce lien est invalide, expiré ou déjà utilisé. Demandez-en un nouveau au Secrétariat général.
          </Alert>
          <ButtonLink href="/connexion" variant="outline" className="mt-6">
            Retour à la connexion
          </ButtonLink>
        </>
      )}
    </div>
  );
}
