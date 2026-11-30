/** Horloge de la requête : isolée pour être appelée depuis les composants serveur. */
export function nowMs(): number {
  return Date.now();
}
