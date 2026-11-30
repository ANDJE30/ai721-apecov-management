/** Filtre anti-spam des formulaires publics (complète le champ piège, le délai et la limitation de débit). */
export function spamReason(fields: Record<string, string | null | undefined>): string | null {
  const all = Object.values(fields).filter(Boolean).join("\n");
  const urls = all.match(/https?:\/\/|www\.[a-z0-9-]+\./gi) ?? [];
  if (urls.length > 2) return "trop de liens";
  if (/<\s*a\s|<\/?script|\[url=|\[link=/i.test(all)) return "balisage interdit";
  if (/(.)\1{14,}/.test(all)) return "caractère répété";
  const name = fields.name ?? fields.firstName ?? "";
  if (name && /https?:|@|\d{5,}/.test(name)) return "nom invalide";
  if (/\b(viagra|casino|crypto ?airdrop|seo services|backlinks?)\b/i.test(all)) return "contenu publicitaire";
  return null;
}
