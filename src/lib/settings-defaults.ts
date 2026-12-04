/** Paramètres par défaut (importables côté serveur et par les scripts). */

export type Tranche = { min: number; max: number | null; amount: number };

export type AppSettings = {
  association: {
    name: string;
    acronym: string;
    motto: string;
    slogan: string;
    address: string;
    city: string;
    phone: string;
    email: string;
    statutesAdoptedOn: string;
  };
  dues: {
    monthlyAmount: number;
    startPeriod: string; // AAAA-MM
    graceMonths: number;
    fiscalYearStartMonth: number; // 9 = septembre
  };
  assistance: {
    slaBusinessHours: number;
    baremeConfirmed: boolean;
    bareme: Record<string, Tranche[]>;
    specialContributionMinYears: number;
    delegationMaxOutsideYaounde: number;
  };
  fines: {
    absenceMemberDeath: number;
    absenceOther: number;
  };
  separation: {
    minYears: number;
    tranches: Tranche[];
  };
  governance: {
    bexMandateYears: number;
    quorumPercent: number;
    partialElectionDelayDays: number;
  };
  security: {
    /** Fonctions pour lesquelles la double authentification est obligatoire. */
    mandatory2fa: "ADMIN" | "SIGNATAIRES" | "BUREAU";
  };
};

const t = (a: number, b: number, c: number, d: number): Tranche[] => [
  { min: 0, max: 4, amount: a },
  { min: 5, max: 10, amount: b },
  { min: 11, max: 20, amount: c },
  { min: 21, max: null, amount: d },
];

export const DEFAULT_SETTINGS: AppSettings = {
  association: {
    name: "Association du Personnel du Collège François-Xavier Vogt",
    acronym: "APECOV",
    motto: "Ora et Labora",
    slogan: "Une famille où on se connaît, une famille où l'on s'aime !",
    address: "Collège François-Xavier Vogt, Mvolyé",
    city: "Yaoundé, Cameroun",
    phone: "",
    email: "contact@apecov-ux.cm",
    statutesAdoptedOn: "2020-01-22",
  },
  dues: { monthlyAmount: 1000, startPeriod: "2025-09", graceMonths: 1, fiscalYearStartMonth: 9 },
  assistance: {
    slaBusinessHours: 48,
    baremeConfirmed: false,
    // Valeurs provisoires : à remplacer par le barème de l'article 13 du règlement intérieur.
    bareme: {
      DECES_MEMBRE: t(100000, 150000, 200000, 250000),
      DECES_CONJOINT: t(50000, 75000, 100000, 125000),
      DECES_ENFANT: t(30000, 50000, 75000, 100000),
      DECES_PARENT: t(25000, 40000, 60000, 80000),
      NAISSANCE: t(10000, 15000, 20000, 25000),
      MARIAGE: t(25000, 35000, 50000, 60000),
      ORDINATION: t(25000, 35000, 50000, 60000),
      MALADIE: t(0, 0, 0, 0),
      AUTRE: t(0, 0, 0, 0),
    },
    specialContributionMinYears: 4,
    delegationMaxOutsideYaounde: 5,
  },
  fines: { absenceMemberDeath: 5000, absenceOther: 1500 },
  separation: {
    minYears: 10,
    tranches: [
      { min: 6, max: 10, amount: 2000 },
      { min: 11, max: 20, amount: 2000 },
      { min: 21, max: null, amount: 3000 },
    ],
  },
  governance: { bexMandateYears: 2, quorumPercent: 50, partialElectionDelayDays: 14 },
  security: { mandatory2fa: "SIGNATAIRES" },
};

