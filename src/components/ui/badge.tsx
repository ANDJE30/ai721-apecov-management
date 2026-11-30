import { cn } from "@/lib/cn";

const tones = {
  gray: "bg-surface-2 text-muted ring-border",
  blue: "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-900/50 dark:text-brand-200 dark:ring-brand-700",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:ring-emerald-800",
  red: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-900/30 dark:text-red-300 dark:ring-red-800",
  amber: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:ring-amber-800",
  orange: "bg-accent-50 text-accent-700 ring-accent-200 dark:bg-accent-900/30 dark:text-accent-300 dark:ring-accent-800",
  teal: "bg-cyan-50 text-cyan-800 ring-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-300 dark:ring-cyan-800",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "gray", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  ACTIF: "green", SUSPENDU: "amber", DEMISSIONNAIRE: "gray", RADIE: "red", PARTI: "gray", DECEDE: "gray",
  VALIDE: "green", EN_ATTENTE: "amber", REJETE: "red",
  BROUILLON: "gray", SOUMIS: "amber", APPROUVE: "blue", PAYE: "green", ANNULE: "gray",
  EN_ETUDE: "blue", VERSE: "green",
  PLANIFIEE: "blue", TENUE: "green", ANNULEE: "gray",
  A_FAIRE: "amber", EN_COURS: "blue", FAIT: "green", ABANDONNE: "gray",
  OUVERTE: "green", CLOTUREE: "gray",
  IMPAYEE: "red", PAYEE: "green", ANNULEE_F: "gray",
  ACCEPTEE: "green", REFUSEE: "red",
  PROJET: "amber", VOTE: "green", CLOTURE: "gray",
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "gray"}>{label}</Badge>;
}
