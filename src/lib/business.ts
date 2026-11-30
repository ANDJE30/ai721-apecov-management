/** Règles métier pures (sans accès base) tirées des statuts et du règlement intérieur. */
import type { Tranche } from "./settings-defaults";

/** Ancienneté en années révolues à une date donnée. */
export function seniorityYears(joinDate: string, at: Date = new Date()): number {
  const j = new Date(`${joinDate}T00:00:00Z`);
  let years = at.getUTCFullYear() - j.getUTCFullYear();
  const m = at.getUTCMonth() - j.getUTCMonth();
  if (m < 0 || (m === 0 && at.getUTCDate() < j.getUTCDate())) years--;
  return Math.max(0, years);
}

export function trancheAmount(tranches: Tranche[] | undefined, years: number): number {
  if (!tranches) return 0;
  const hit = tranches.find((t) => years >= t.min && (t.max === null || years <= t.max));
  return hit?.amount ?? 0;
}

/** Liste des périodes AAAA-MM de start à end inclus. */
export function periodsBetween(start: string, end: string): string[] {
  const out: string[] = [];
  let [y, m] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard++ < 600) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

export function addMonths(period: string, delta: number): string {
  const [y, m] = period.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

export function maxPeriod(a: string, b: string) {
  return a > b ? a : b;
}

/**
 * Périodes de cotisation dues par un membre : depuis max(début des cotisations, mois d'adhésion)
 * jusqu'au mois courant (ou au départ).
 */
export function expectedPeriods(opts: {
  joinDate: string;
  leftDate?: string | null;
  startPeriod: string;
  current: string;
}): string[] {
  const from = maxPeriod(opts.startPeriod, opts.joinDate.slice(0, 7));
  const to = opts.leftDate ? (opts.leftDate.slice(0, 7) < opts.current ? opts.leftDate.slice(0, 7) : opts.current) : opts.current;
  if (from > to) return [];
  return periodsBetween(from, to);
}

export type Standing = {
  inGoodStanding: boolean;
  expected: number;
  paid: number;
  unpaidPeriods: string[];
  arrearsAmount: number;
  unpaidFines: number;
  reasons: string[];
};

/**
 * Un membre est « en règle » s'il est actif, à jour de ses cotisations (tolérance de graceMonths mois)
 * et sans amende impayée.
 */
export function computeStanding(opts: {
  status: string;
  category: string;
  joinDate: string;
  leftDate?: string | null;
  paidPeriods: Set<string>;
  unpaidFinesAmount: number;
  monthlyAmount: number;
  startPeriod: string;
  graceMonths: number;
  current: string;
}): Standing {
  const reasons: string[] = [];
  // Les membres d'honneur et sympathisants ne sont pas soumis à la cotisation mensuelle.
  const subject = opts.category === "ORDINAIRE";
  const expected = subject
    ? expectedPeriods({ joinDate: opts.joinDate, leftDate: opts.leftDate, startPeriod: opts.startPeriod, current: opts.current })
    : [];
  const unpaid = expected.filter((p) => !opts.paidPeriods.has(p));
  const limit = addMonths(opts.current, -opts.graceMonths);
  const lateUnpaid = unpaid.filter((p) => p <= limit);
  if (opts.status !== "ACTIF") reasons.push("Statut : membre non actif");
  if (lateUnpaid.length > 0) reasons.push(`${lateUnpaid.length} mois de cotisation en retard`);
  if (opts.unpaidFinesAmount > 0) reasons.push("Amende(s) impayée(s)");
  return {
    inGoodStanding: reasons.length === 0,
    expected: expected.length,
    paid: expected.length - unpaid.length,
    unpaidPeriods: unpaid,
    arrearsAmount: lateUnpaid.length * opts.monthlyAmount,
    unpaidFines: opts.unpaidFinesAmount,
    reasons,
  };
}

/** Échéance à N heures ouvrables (lundi-vendredi) après le dépôt. */
export function addBusinessHours(from: Date, hours: number): Date {
  const d = new Date(from.getTime());
  let remaining = hours;
  while (remaining > 0) {
    d.setTime(d.getTime() + 60 * 60 * 1000);
    const day = d.getUTCDay(); // Cameroun : UTC+1, l'écart est négligeable pour le décompte
    if (day !== 0 && day !== 6) remaining--;
  }
  return d;
}

/** Montant proposé pour une assistance selon le barème et l'ancienneté. */
export function proposedAssistance(bareme: Record<string, Tranche[]>, type: string, years: number): number {
  return trancheAmount(bareme[type], years);
}

/** Prime de bonne séparation : montant de main levée par membre selon l'ancienneté du partant. */
export function separationPerMember(tranches: Tranche[], minYears: number, years: number): number | null {
  if (years < minYears) return null;
  return trancheAmount(tranches, years);
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
