import { Search } from "lucide-react";

/** Barre de filtres en GET : fonctionne sans JavaScript. */
export function FilterBar({
  q,
  placeholder = "Rechercher…",
  selects = [],
  children,
}: {
  q?: string;
  placeholder?: string;
  selects?: { name: string; value?: string; options: { value: string; label: string }[]; label: string }[];
  children?: React.ReactNode;
}) {
  return (
    <form method="get" className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row sm:flex-wrap sm:items-center" role="search">
      <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input name="q" defaultValue={q} placeholder={placeholder} className="input pl-9" aria-label="Recherche" />
      </div>
      {selects.map((s) => (
        <select key={s.name} name={s.name} defaultValue={s.value ?? ""} className="input sm:w-auto" aria-label={s.label}>
          <option value="">{s.label}</option>
          {s.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
      {children}
      <button type="submit" className="h-10 rounded-xl bg-brand-800 px-4 text-sm font-semibold text-white hover:bg-brand-700 dark:bg-brand-600">
        Filtrer
      </button>
    </form>
  );
}

export function Tabs({ tabs, active, base }: { tabs: { key: string; label: string; count?: number }[]; active: string; base: string }) {
  return (
    <div className="no-print mb-6 flex gap-1 overflow-x-auto border-b border-border" role="tablist">
      {tabs.map((t) => {
        const on = t.key === active;
        const sep = base.includes("?") ? "&" : "?";
        return (
          <a
            key={t.key}
            href={`${base}${sep}onglet=${t.key}`}
            role="tab"
            aria-selected={on}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${on ? "border-accent-500 text-text" : "border-transparent text-muted hover:text-text"}`}
          >
            {t.label}
            {t.count !== undefined ? <span className="ml-1.5 rounded-full bg-surface-2 px-1.5 py-0.5 text-xs">{t.count}</span> : null}
          </a>
        );
      })}
    </div>
  );
}
