import { Info } from "lucide-react";

/** Rendu des articles : listes « - », alinéas « a. », notes entre crochets pour les passages à compléter. */
export function LegalBody({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="prose-apecov">
      {blocks.map((block, i) => {
        const trimmed = block.trim();
        if (/^\[.*\]$/s.test(trimmed)) {
          return (
            <p key={i} className="flex gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
              <Info className="mt-1 size-4 shrink-0" />
              <span>{trimmed.slice(1, -1)}</span>
            </p>
          );
        }
        const lines = trimmed.split("\n");
        const intro: string[] = [];
        const items: string[] = [];
        const after: string[] = [];
        for (const l of lines) {
          if (l.startsWith("- ")) items.push(l.slice(2));
          else if (items.length) after.push(l);
          else intro.push(l);
        }
        return (
          <div key={i}>
            {intro.map((l, k) =>
              /^[a-e]\.\s/.test(l) ? (
                <p key={k} className="my-1.5 pl-6 -indent-6">
                  <span className="mr-2 font-semibold text-brand-700 dark:text-brand-300">{l.slice(0, 2)}</span>
                  {l.slice(3)}
                </p>
              ) : /^(d\.\d|Cas d'un|Les membres d'honneur)/.test(l) ? (
                <p key={k} className="mt-4 mb-1 font-semibold text-text">{l}</p>
              ) : (
                <p key={k}>{l}</p>
              ),
            )}
            {items.length ? (
              <ul>
                {items.map((it, k) => (
                  <li key={k}>{it}</li>
                ))}
              </ul>
            ) : null}
            {after.map((l, k) => (
              <p key={`a${k}`}>{l}</p>
            ))}
          </div>
        );
      })}
    </div>
  );
}
