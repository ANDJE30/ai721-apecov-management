"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Signale chaque page vue de la vitrine (uniquement monté si le visiteur a accepté la mesure). */
export function AudienceTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const payload = JSON.stringify({ path: pathname, referrer: document.referrer || null });
    try {
      if (!navigator.sendBeacon?.("/api/audience", new Blob([payload], { type: "application/json" }))) {
        void fetch("/api/audience", { method: "POST", body: payload, keepalive: true, headers: { "Content-Type": "application/json" } });
      }
    } catch {
      /* mesure facultative : aucune erreur visible */
    }
  }, [pathname]);
  return null;
}
