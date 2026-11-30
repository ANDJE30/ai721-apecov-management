/** Formatage et libellés partagés (serveur et client). */

export function fcfa(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  return `${new Intl.NumberFormat("fr-FR").format(n).replace(/ /g, " ")} F CFA`;
}

export function num(n: number | null | undefined): string {
  return new Intl.NumberFormat("fr-FR").format(Number(n ?? 0));
}

const TZ = "Africa/Douala";

export function dateFr(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T12:00:00` : d) : d;
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ, ...opts }).format(
    date,
  );
}

/** Formatage brut sans options par défaut (ex. jour seul, mois seul). */
export function fmtDate(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T12:00:00` : d) : d;
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, ...opts }).format(date);
}

export function dateTimeFr(d: Date | string | null | undefined): string {
  return dateFr(d, { hour: "2-digit", minute: "2-digit" });
}

export function longDateFr(d: Date | string | null | undefined): string {
  return dateFr(d, { day: "numeric", month: "long", year: "numeric", weekday: "long" });
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MONTHS_LONG = [
  "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre",
];

export function periodLabel(period: string, long = false): string {
  const [y, m] = period.split("-").map(Number);
  return `${(long ? MONTHS_LONG : MONTHS)[m - 1]} ${y}`;
}

export function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function currentPeriod(): string {
  return todayIso().slice(0, 7);
}

export const CATEGORY_LABELS: Record<string, string> = {
  HONNEUR: "Membre d'honneur",
  ORDINAIRE: "Membre ordinaire",
  SYMPATHISANT: "Sympathisant",
};

export const STATUS_LABELS: Record<string, string> = {
  ACTIF: "Actif",
  SUSPENDU: "Suspendu",
  DEMISSIONNAIRE: "Démissionnaire",
  RADIE: "Radié",
  PARTI: "Parti du collège",
  DECEDE: "Décédé",
};

export const POSITION_LABELS: Record<string, string> = {
  PRESIDENT: "Président exécutif",
  VICE_PRESIDENT: "Vice-président exécutif",
  SECRETAIRE_GENERAL: "Secrétaire général",
  SECRETAIRE_ADJOINT: "Secrétaire général adjoint",
  TRESORIER: "Trésorier",
  COMMISSAIRE_COMPTES: "Commissaire aux comptes",
  COMMISSION_CONTROLE: "Commission de contrôle",
  CONSEILLER: "Conseiller",
  DELEGUE: "Délégué",
  CHARGE_MISSION: "Chargé de mission",
};

export const RELATION_LABELS: Record<string, string> = {
  CONJOINT: "Conjoint(e)",
  ENFANT: "Enfant",
  PERE: "Père",
  MERE: "Mère",
  AUTRE: "Autre",
};

export const PAYMENT_TYPE_LABELS: Record<string, string> = {
  COTISATION: "Cotisation mensuelle",
  CONTRIBUTION_VOLONTAIRE: "Contribution volontaire",
  CONTRIBUTION_SPECIALE: "Contribution spéciale",
  AMENDE: "Amende",
  ADHESION: "Frais d'adhésion",
  DON: "Don",
  AUTRE: "Autre recette",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  ESPECES: "Espèces",
  ORANGE_MONEY: "Orange Money",
  MTN_MOMO: "MTN Mobile Money",
  VIREMENT: "Virement bancaire",
  RETENUE_SALAIRE: "Retenue sur salaire",
  CHEQUE: "Chèque",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  VALIDE: "Validé",
  EN_ATTENTE: "En attente",
  REJETE: "Rejeté",
};

export const TX_CATEGORY_LABELS: Record<string, string> = {
  COTISATIONS: "Cotisations",
  CONTRIBUTIONS: "Contributions",
  AMENDES: "Amendes",
  ADHESIONS: "Adhésions",
  DONS: "Dons",
  ASSISTANCE: "Assistances",
  DELEGATION: "Délégations",
  FONCTIONNEMENT: "Fonctionnement",
  PATRIMOINE: "Patrimoine",
  EVENEMENTS: "Événements",
  AUTRE: "Autre",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  BROUILLON: "Brouillon",
  SOUMIS: "En signature",
  APPROUVE: "Approuvé",
  PAYE: "Payé",
  REJETE: "Rejeté",
  ANNULE: "Annulé",
};

export const ASSISTANCE_TYPE_LABELS: Record<string, string> = {
  DECES_MEMBRE: "Décès d'un membre",
  DECES_CONJOINT: "Décès du conjoint",
  DECES_ENFANT: "Décès d'un enfant",
  DECES_PARENT: "Décès d'un parent (père ou mère)",
  NAISSANCE: "Naissance",
  MARIAGE: "Mariage",
  ORDINATION: "Ordination",
  MALADIE: "Maladie ou hospitalisation",
  AUTRE: "Autre événement",
};

export const ASSISTANCE_STATUS_LABELS: Record<string, string> = {
  SOUMIS: "Déposé",
  EN_ETUDE: "En étude",
  APPROUVE: "Approuvé",
  REJETE: "Rejeté",
  VERSE: "Versé",
};

export const MEETING_TYPE_LABELS: Record<string, string> = {
  AG_ORDINAIRE: "Assemblée générale ordinaire",
  AG_EXTRAORDINAIRE: "Assemblée générale extraordinaire",
  BEX: "Réunion du Bureau exécutif",
  EMI: "Réunion d'EMI",
  COMMISSION: "Commission",
  AUTRE: "Autre réunion",
};

export const MEETING_STATUS_LABELS: Record<string, string> = {
  PLANIFIEE: "Planifiée",
  TENUE: "Tenue",
  ANNULEE: "Annulée",
};

export const DECISION_STATUS_LABELS: Record<string, string> = {
  A_FAIRE: "À faire",
  EN_COURS: "En cours",
  FAIT: "Fait",
  ABANDONNE: "Abandonné",
};

export const SANCTION_LABELS: Record<string, string> = {
  AVERTISSEMENT: "Avertissement",
  RETENUE_SOURCE: "Retenue à la source",
  SUSPENSION_BEX: "Suspension d'activités au BEX",
  DECHEANCE: "Déchéance de fonction (5 ans max.)",
  SUSPENSION_MEMBRE: "Suspension de membre",
  RADIATION: "Radiation",
};

export const DOC_CATEGORY_LABELS: Record<string, string> = {
  STATUTS: "Statuts",
  REGLEMENT: "Règlement intérieur",
  PROCES_VERBAL: "Procès-verbal / compte rendu",
  RAPPORT_CAC: "Rapport des commissaires aux comptes",
  RAPPORT_FINANCIER: "Rapport financier",
  CORRESPONDANCE: "Correspondance",
  JUSTIFICATIF: "Justificatif",
  AUTRE: "Autre",
};

export const VISIBILITY_LABELS: Record<string, string> = {
  PUBLIC: "Public (vitrine)",
  MEMBRES: "Tous les membres",
  BUREAU: "Bureau et contrôle",
};

export const CONDITION_LABELS: Record<string, string> = {
  NEUF: "Neuf",
  BON: "Bon état",
  MOYEN: "État moyen",
  MAUVAIS: "Mauvais état",
  HORS_SERVICE: "Hors service",
};

export const CAMPAIGN_TYPE_LABELS: Record<string, string> = {
  VOLONTAIRE: "Contribution volontaire (main levée)",
  SPECIALE: "Contribution spéciale (décès)",
  BONNE_SEPARATION: "Prime de bonne séparation",
};

export function initials(first?: string | null, last?: string | null): string {
  return `${(first ?? "").charAt(0)}${(last ?? "").charAt(0)}`.toUpperCase() || "?";
}
