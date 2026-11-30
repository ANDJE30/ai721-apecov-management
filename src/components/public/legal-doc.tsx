import { Download, FileWarning } from "lucide-react";
import { LegalBody } from "@/components/legal-body";
import { PrintButton } from "@/components/print-button";
import { buttonClass } from "@/components/ui/button";
import { dateFr } from "@/lib/format";

type Article = {
  id: string;
  section: string | null;
  number: string;
  heading: string | null;
  body: string;
  isComplete: boolean;
  updatedAt: Date;
};

export function LegalDoc({ title, intro, articles }: { title: string; intro: string; articles: Article[] }) {
  const sections: { name: string; items: Article[] }[] = [];
  for (const a of articles) {
    const name = a.section ?? "Dispositions";
    const last = sections[sections.length - 1];
    if (last && last.name === name) last.items.push(a);
    else sections.push({ name, items: [a] });
  }
  const incomplete = articles.filter((a) => !a.isComplete).length;
  const lastUpdate = articles.reduce<Date | null>((d, a) => (!d || a.updatedAt > d ? a.updatedAt : d), null);
  const anchor = (a: Article) => `article-${a.number.replace(/[^0-9a-z]+/gi, "-")}`;
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <header className="max-w-3xl">
        <p className="text-sm font-bold tracking-wide text-accent-600 uppercase">Textes officiels de l&apos;APECOV</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-3 text-muted">{intro}</p>
        <div className="no-print mt-5 flex flex-wrap gap-2">
          <a href="/docs/statuts-reglement-apecov.pdf" className={buttonClass("primary")} download>
            <Download className="size-4" /> Brochure PDF
          </a>
          <PrintButton />
        </div>
        {incomplete > 0 ? (
          <p className="no-print mt-5 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
            <FileWarning className="mt-0.5 size-4 shrink-0" />
            {incomplete} article(s) restent à saisir depuis la brochure imprimée : la version numérique reçue ne contient pas toutes les
            pages. Le Secrétariat général les complète depuis l&apos;espace de gestion.
          </p>
        ) : null}
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[260px_1fr]">
        <nav aria-label="Sommaire" className="no-print lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto">
          <p className="text-xs font-bold tracking-wide text-muted uppercase">Sommaire</p>
          <ul className="mt-3 space-y-4 text-sm">
            {sections.map((s) => (
              <li key={s.name}>
                <p className="font-semibold text-text">{s.name}</p>
                <ul className="mt-1.5 space-y-1 border-l border-border pl-3">
                  {s.items.map((a) => (
                    <li key={a.id}>
                      <a href={`#${anchor(a)}`} className="text-muted hover:text-brand-700 dark:hover:text-brand-300">
                        Art. {a.number}
                        {a.heading ? ` · ${a.heading}` : ""}
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-10">
          {sections.map((s) => (
            <section key={s.name}>
              <h2 className="border-b-2 border-accent-500 pb-2 text-center text-base font-extrabold tracking-wide text-brand-800 uppercase dark:text-brand-200">
                {s.name}
              </h2>
              <div className="mt-6 space-y-6">
                {s.items.map((a) => (
                  <article key={a.id} id={anchor(a)} className="card scroll-mt-24 p-5 sm:p-7">
                    <h3 className="text-lg font-bold">
                      <span className="text-accent-600">Article {a.number}</span>
                      {a.heading ? <span className="text-text"> · {a.heading}</span> : null}
                    </h3>
                    <div className="mt-3">
                      <LegalBody text={a.body} />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
          {lastUpdate ? <p className="text-xs text-muted">Dernière mise à jour en ligne : {dateFr(lastUpdate)}.</p> : null}
        </div>
      </div>
    </div>
  );
}
