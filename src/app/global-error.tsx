"use client";

/** Dernier recours si la mise en page racine elle-même échoue (styles intégrés, aucune dépendance). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f6f7fb", color: "#121a33", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, padding: 16 }}>
        <main style={{ maxWidth: 480, textAlign: "center" }}>
          <p style={{ color: "#ad3c13", fontWeight: 700, letterSpacing: 1 }}>ERREUR</p>
          <h1 style={{ fontSize: 28, margin: "8px 0" }}>Le site rencontre un incident</h1>
          <p style={{ color: "#5b6480" }}>
            Réessayez dans un instant. Si le problème persiste, transmettez ce code au Secrétariat : <code>{error.digest ?? "inconnu"}</code>
          </p>
          <button onClick={reset} style={{ marginTop: 16, padding: "10px 18px", borderRadius: 12, border: 0, background: "#1b2a6b", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
