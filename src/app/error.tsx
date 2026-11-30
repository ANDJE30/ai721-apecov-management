"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="contenu" className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-extrabold">Un incident est survenu</h1>
      <p className="mt-2 max-w-md text-muted">
        La page n&apos;a pas pu s&apos;afficher. Réessayez ; si le problème persiste, transmettez ce code à l&apos;administrateur :{" "}
        <code className="rounded bg-surface-2 px-1.5 py-0.5">{error.digest ?? "inconnu"}</code>
      </p>
      <Button className="mt-6" onClick={reset}>
        Réessayer
      </Button>
    </main>
  );
}
