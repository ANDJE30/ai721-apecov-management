/**
 * Initialisation idempotente de la base :
 *  - paramètres par défaut, textes officiels (statuts et règlement intérieur) ;
 *  - compte administrateur initial (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD) ;
 *  - jeu de démonstration si SEED_DEMO=true et si la base ne contient encore aucun membre.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import { count, eq } from "drizzle-orm";
import postgres from "postgres";
import { hash } from "@node-rs/argon2";
import * as s from "../src/db/schema";
import { STATUTS, REGLEMENT } from "../src/content/legal";
import { DEFAULT_SETTINGS_SEED } from "./seed-settings";
import { addBusinessHours, periodsBetween } from "../src/lib/business";
import { sslFor } from "../src/db/ssl";
import { explainDatabaseError, normalizeDatabaseUrl } from "../src/db/url";

const url = normalizeDatabaseUrl(process.env.DATABASE_URL);
if (!url) {
  console.warn("[seed] DATABASE_URL absent : initialisation ignorée.");
  process.exit(0);
}
const client = postgres(url, { max: 1, prepare: false, ssl: sslFor(url) });
const db = drizzle(client, { schema: s });

const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;
const token = () => randomBytes(24).toString("base64url");
const iso = (d: Date) => d.toISOString().slice(0, 10);

async function seedSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS_SEED)) {
    await db.insert(s.settings).values({ key, value }).onConflictDoNothing();
  }
}

async function seedLegal() {
  const [{ n }] = await db.select({ n: count() }).from(s.legalArticles);
  if (n > 0) return;
  const rows = [...STATUTS, ...REGLEMENT].map((a, i) => ({ ...a, sortOrder: (i + 1) * 10 }));
  await db.insert(s.legalArticles).values(rows);
  console.log(`[seed] ${rows.length} articles de textes officiels insérés.`);
}

async function seedAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@apecov-ux.cm").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const existing = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email));
  if (existing.length) return;
  if (!password || password.length < 12) {
    console.warn("[seed] SEED_ADMIN_PASSWORD absent ou trop court (12 caractères min.) : aucun administrateur créé.");
    return;
  }
  await db.insert(s.users).values({
    email,
    passwordHash: await hash(password, ARGON),
    role: "SUPER_ADMIN",
    displayName: "Administrateur APECOV",
    mustChangePassword: true,
  });
  console.log(`[seed] Administrateur créé : ${email} (changement de mot de passe exigé à la première connexion).`);
}

/* ------------------------------------------------------------------ */
/* Démonstration                                                       */
/* ------------------------------------------------------------------ */

const PEOPLE: [string, string, "M" | "F", string, string, string][] = [
  // prénom, nom, sexe, fonction, date d'entrée, catégorie
  ["Jean-Paul", "MBALLA", "M", "Enseignant de mathématiques", "2006-09-04", "ORDINAIRE"],
  ["Christine", "NGO BIYONG", "F", "Enseignante de français", "2009-09-07", "ORDINAIRE"],
  ["Hervé", "ESSOMBA", "M", "Surveillant général", "2012-09-03", "ORDINAIRE"],
  ["Pélagie", "ATANGANA", "F", "Économe", "2004-01-12", "ORDINAIRE"],
  ["Serge", "NKOULOU", "M", "Enseignant de SVT", "2015-09-07", "ORDINAIRE"],
  ["Mireille", "FOUDA", "F", "Enseignante d'anglais", "2011-09-05", "ORDINAIRE"],
  ["Thierry", "ONANA", "M", "Enseignant de physique-chimie", "2017-09-04", "ORDINAIRE"],
  ["Brigitte", "EBODÉ", "F", "Secrétaire de direction", "2002-03-01", "ORDINAIRE"],
  ["Armand", "TCHOUPO", "M", "Enseignant d'histoire-géographie", "2019-09-02", "ORDINAIRE"],
  ["Viviane", "MANGA", "F", "Bibliothécaire", "2013-10-01", "ORDINAIRE"],
  ["Rodrigue", "BELINGA", "M", "Enseignant d'EPS", "2016-09-05", "ORDINAIRE"],
  ["Solange", "NDZANA", "F", "Infirmière", "2010-02-15", "ORDINAIRE"],
  ["Gaston", "ABENA", "M", "Agent d'entretien", "1999-09-06", "ORDINAIRE"],
  ["Félicité", "OWONA", "F", "Enseignante de philosophie", "2014-09-01", "ORDINAIRE"],
  ["Patrice", "MVOGO", "M", "Informaticien", "2020-09-07", "ORDINAIRE"],
  ["Laurentine", "ZE", "F", "Comptable", "2008-04-01", "ORDINAIRE"],
  ["Martial", "EYENGA", "M", "Enseignant d'allemand", "2021-09-06", "ORDINAIRE"],
  ["Odile", "MEKA", "F", "Conseillère d'orientation", "2018-09-03", "ORDINAIRE"],
  ["Bertrand", "NANA", "M", "Enseignant d'informatique", "2022-09-05", "ORDINAIRE"],
  ["Rosalie", "ELOUNDOU", "F", "Censeur", "2005-09-05", "ORDINAIRE"],
  ["Ignace", "AMOUGOU", "M", "Chauffeur", "2003-06-02", "ORDINAIRE"],
  ["Clarisse", "BIDIAS", "F", "Enseignante d'espagnol", "2023-09-04", "ORDINAIRE"],
  ["Émile", "NDJOMO", "M", "Gardien", "2001-01-08", "ORDINAIRE"],
  ["Prisca", "AYISSI", "F", "Aide-comptable", "2024-01-08", "ORDINAIRE"],
  ["Père Paul", "ETOGA", "M", "Aumônier", "2016-09-01", "HONNEUR"],
  ["Didier", "KAMGA", "M", "Prestataire cantine", "2019-01-14", "SYMPATHISANT"],
];

async function seedDemo() {
  const [{ n }] = await db.select({ n: count() }).from(s.members);
  if (n > 0) return;
  console.log("[seed] Création du jeu de démonstration…");

  const teams = await db
    .insert(s.emiTeams)
    .values([
      { name: "EMI Saint-Joseph", description: "Équipe mobile d'intervention, secteur administration" },
      { name: "EMI Sainte-Thérèse", description: "Équipe mobile d'intervention, secteur premier cycle" },
      { name: "EMI Saint-Paul", description: "Équipe mobile d'intervention, secteur second cycle" },
    ])
    .returning();

  const memberRows = await db
    .insert(s.members)
    .values(
      PEOPLE.map(([firstName, lastName, gender, fn, joinDate, category], i) => ({
        matricule: `APC-${String(i + 1).padStart(4, "0")}`,
        firstName,
        lastName,
        gender,
        collegeFunction: fn,
        joinDate,
        category: category as "ORDINAIRE" | "HONNEUR" | "SYMPATHISANT",
        phone: `6${(70000000 + i * 1371937) % 100000000}`.slice(0, 9).replace(/(\d)(\d{2})(\d{2})(\d{2})(\d{2})/, "$1 $2 $3 $4 $5"),
        email: `${firstName.split(/[ -]/)[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")}.${lastName
          .toLowerCase()
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "")
          .replace(/[^a-z]/g, "")}@demo.apecov-ux.cm`,
        emiTeamId: teams[i % 3].id,
        birthDate: `${1965 + (i * 7) % 30}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
        cardToken: token(),
        address: "Yaoundé",
      })),
    )
    .returning();

  const M = (i: number) => memberRows[i];
  await db.update(s.emiTeams).set({ captainId: M(4).id, viceCaptainId: M(9).id }).where(eq(s.emiTeams.id, teams[0].id));
  await db.update(s.emiTeams).set({ captainId: M(5).id, viceCaptainId: M(13).id }).where(eq(s.emiTeams.id, teams[1].id));
  await db.update(s.emiTeams).set({ captainId: M(6).id, viceCaptainId: M(10).id }).where(eq(s.emiTeams.id, teams[2].id));

  await db.insert(s.familyMembers).values([
    { memberId: M(0).id, relation: "CONJOINT", fullName: "Marie MBALLA" },
    { memberId: M(0).id, relation: "ENFANT", fullName: "Junior MBALLA", birthDate: "2012-05-14" },
    { memberId: M(1).id, relation: "MERE", fullName: "Thérèse NGO NDJOCK" },
    { memberId: M(2).id, relation: "CONJOINT", fullName: "Sandrine ESSOMBA" },
    { memberId: M(4).id, relation: "PERE", fullName: "André NKOULOU", isDeceased: true },
  ]);

  // Bureau exécutif 2025-2027 et organes de contrôle
  const start = "2025-10-15";
  const end = "2027-10-14";
  const bex: [number, (typeof s.positionEnum.enumValues)[number]][] = [
    [0, "PRESIDENT"],
    [5, "VICE_PRESIDENT"],
    [2, "SECRETAIRE_GENERAL"],
    [9, "SECRETAIRE_ADJOINT"],
    [15, "TRESORIER"],
    [7, "COMMISSAIRE_COMPTES"],
    [12, "COMMISSAIRE_COMPTES"],
    [11, "COMMISSION_CONTROLE"],
    [19, "COMMISSION_CONTROLE"],
    [3, "CONSEILLER"],
    [13, "DELEGUE"],
  ];
  await db.insert(s.mandates).values(bex.map(([i, position]) => ({ memberId: M(i).id, position, startDate: start, endDate: end })));

  // Comptes utilisateurs de démonstration (mot de passe commun, à ne jamais utiliser en production)
  const demoPass = await hash("Demo-Apecov-2026!", ARGON);
  const accounts: [number, (typeof s.roleEnum.enumValues)[number], string][] = [
    [0, "PRESIDENT", "president@demo.apecov-ux.cm"],
    [5, "VICE_PRESIDENT", "vice-president@demo.apecov-ux.cm"],
    [2, "SECRETAIRE_GENERAL", "sg@demo.apecov-ux.cm"],
    [9, "SECRETAIRE_ADJOINT", "sga@demo.apecov-ux.cm"],
    [15, "TRESORIER", "tresorier@demo.apecov-ux.cm"],
    [7, "COMMISSAIRE_COMPTES", "commissaire@demo.apecov-ux.cm"],
    [11, "CONTROLEUR", "controle@demo.apecov-ux.cm"],
    [6, "MEMBRE", "membre@demo.apecov-ux.cm"],
  ];
  const userRows = await db
    .insert(s.users)
    .values(
      accounts.map(([i, role, email]) => ({
        email,
        passwordHash: demoPass,
        role,
        memberId: M(i).id,
        displayName: `${M(i).firstName} ${M(i).lastName}`,
        mustChangePassword: false,
      })),
    )
    .returning();
  const treasurer = userRows.find((u) => u.role === "TRESORIER")!;
  const president = userRows.find((u) => u.role === "PRESIDENT")!;
  const sg = userRows.find((u) => u.role === "SECRETAIRE_GENERAL")!;

  // Cotisations : septembre 2025 à novembre 2026, avec quelques retards
  const periods = periodsBetween("2025-09", "2026-11");
  const late: Record<number, number> = { 8: 4, 16: 3, 18: 6, 21: 2, 23: 5 }; // index membre -> mois impayés en fin de période
  const payRows: (typeof s.payments.$inferInsert)[] = [];
  let seq = 1;
  memberRows.forEach((m, i) => {
    if (m.category !== "ORDINAIRE") return;
    const skip = late[i] ?? 0;
    const due = periods.filter((p) => p >= m.joinDate.slice(0, 7));
    due.slice(0, Math.max(0, due.length - skip)).forEach((p, k) => {
      const methods = ["ESPECES", "ORANGE_MONEY", "MTN_MOMO", "RETENUE_SALAIRE"] as const;
      payRows.push({
        receiptNumber: `REC-${p.replace("-", "")}-${String(seq++).padStart(5, "0")}`,
        memberId: m.id,
        type: "COTISATION",
        method: methods[(i + k) % 4],
        status: "VALIDE",
        amount: 1000,
        period: p,
        paidAt: `${p}-${String(5 + (i % 20)).padStart(2, "0")}`,
        recordedById: treasurer.id,
        validatedById: treasurer.id,
      });
    });
  });
  // Une déclaration Mobile Money en attente de validation
  payRows.push({
    memberId: M(18).id,
    type: "COTISATION",
    method: "ORANGE_MONEY",
    status: "EN_ATTENTE",
    amount: 1000,
    period: "2026-06",
    reference: "MP260611.1523.C45879",
    paidAt: "2026-11-24",
    notes: "Déclaré par le membre depuis son espace",
  });
  const inserted = await db.insert(s.payments).values(payRows).returning();
  const txs = inserted
    .filter((p) => p.status === "VALIDE")
    .map((p) => ({
      date: p.paidAt,
      direction: "RECETTE" as const,
      category: "COTISATIONS" as const,
      amount: p.amount,
      label: `Cotisation ${p.period}`,
      paymentId: p.id,
      recordedById: treasurer.id,
    }));
  for (let i = 0; i < txs.length; i += 500) await db.insert(s.transactions).values(txs.slice(i, i + 500));

  // Amendes
  await db.insert(s.fines).values([
    { memberId: M(18).id, reason: "Absence non justifiée aux obsèques d'un parent de membre (art. 13 RI)", amount: 1500, issuedAt: "2026-03-20", createdById: sg.id },
    { memberId: M(10).id, reason: "Absence non justifiée à la levée de corps (art. 13 RI)", amount: 1500, issuedAt: "2026-02-10", status: "PAYEE", createdById: sg.id },
  ]);

  // Assistance en cours et délégation
  const now = new Date();
  const [assist] = await db
    .insert(s.assistanceRequests)
    .values({
      reference: "ASS-2026-0007",
      memberId: M(1).id,
      type: "DECES_PARENT",
      concernedPerson: "Thérèse NGO NDJOCK (mère)",
      eventDate: iso(new Date(now.getTime() - 2 * 86400000)),
      location: "Éséka",
      outsideYaounde: true,
      description: "Décès de la mère du membre. Inhumation prévue à Éséka le samedi suivant.",
      status: "EN_ETUDE",
      submittedAt: new Date(now.getTime() - 20 * 3600000),
      dueAt: addBusinessHours(new Date(now.getTime() - 20 * 3600000), 48),
      seniorityYears: 17,
      amountProposed: 60000,
      createdById: president.id,
    })
    .returning();
  await db.insert(s.assistanceRequests).values([
    {
      reference: "ASS-2026-0005",
      memberId: M(4).id,
      type: "NAISSANCE",
      concernedPerson: "Grâce NKOULOU",
      eventDate: "2026-09-18",
      location: "Yaoundé",
      status: "VERSE",
      submittedAt: new Date("2026-09-21T09:00:00Z"),
      dueAt: new Date("2026-09-23T09:00:00Z"),
      decidedAt: new Date("2026-09-22T11:00:00Z"),
      decidedById: president.id,
      seniorityYears: 11,
      amountProposed: 20000,
      amountApproved: 20000,
      decisionNote: "Félicitations du Bureau au couple.",
      createdById: president.id,
    },
    {
      reference: "ASS-2026-0006",
      memberId: M(13).id,
      type: "MARIAGE",
      concernedPerson: "Mariage religieux",
      eventDate: "2026-12-12",
      location: "Paroisse de Mvolyé, Yaoundé",
      status: "APPROUVE",
      submittedAt: new Date("2026-11-10T10:00:00Z"),
      dueAt: new Date("2026-11-12T10:00:00Z"),
      decidedAt: new Date("2026-11-11T15:00:00Z"),
      decidedById: president.id,
      seniorityYears: 12,
      amountProposed: 50000,
      amountApproved: 50000,
      decisionNote: "Délégation de 3 membres prévue.",
      createdById: president.id,
    },
  ]);
  const [deleg] = await db
    .insert(s.delegations)
    .values({
      assistanceId: assist.id,
      title: "Délégation aux obsèques de la mère de Mme NGO BIYONG",
      destination: "Éséka",
      departureDate: iso(new Date(now.getTime() + 3 * 86400000)),
      leaderId: M(2).id,
      budget: 45000,
    })
    .returning();
  await db.insert(s.delegationMembers).values([2, 9, 11, 19].map((i) => ({ delegationId: deleg.id, memberId: M(i).id })));

  // Ordres de paiement
  const [op1] = await db
    .insert(s.paymentOrders)
    .values({
      number: "OP-2026-0012",
      beneficiary: "Christine NGO BIYONG",
      purpose: "Assistance décès d'un parent (dossier ASS-2026-0007)",
      amount: 60000,
      category: "ASSISTANCE",
      status: "SOUMIS",
      assistanceId: assist.id,
      createdById: treasurer.id,
      submittedAt: new Date(),
    })
    .returning();
  await db.insert(s.orderSignatures).values({ orderId: op1.id, userId: treasurer.id, role: "TRESORIER" });
  const [op2] = await db
    .insert(s.paymentOrders)
    .values({
      number: "OP-2026-0011",
      beneficiary: "Serge NKOULOU",
      purpose: "Assistance naissance (dossier ASS-2026-0005)",
      amount: 20000,
      category: "ASSISTANCE",
      status: "PAYE",
      createdById: treasurer.id,
      submittedAt: new Date("2026-09-22T12:00:00Z"),
      approvedAt: new Date("2026-09-22T16:00:00Z"),
      paidAt: new Date("2026-09-23T10:00:00Z"),
      paidById: treasurer.id,
      odReference: "OD-PRINC-2026-118",
    })
    .returning();
  await db.insert(s.orderSignatures).values([
    { orderId: op2.id, userId: treasurer.id, role: "TRESORIER" },
    { orderId: op2.id, userId: president.id, role: "PRESIDENT" },
  ]);
  await db.insert(s.transactions).values([
    { date: "2026-09-23", direction: "DEPENSE", category: "ASSISTANCE", amount: 20000, label: "OP-2026-0011 · Assistance naissance", orderId: op2.id, recordedById: treasurer.id },
    { date: "2026-10-02", direction: "DEPENSE", category: "FONCTIONNEMENT", amount: 12500, label: "Fournitures de secrétariat (registres, chemises)", recordedById: treasurer.id },
    { date: "2026-06-24", direction: "DEPENSE", category: "EVENEMENTS", amount: 85000, label: "Fête de fin d'année du personnel", recordedById: treasurer.id },
    { date: "2026-01-15", direction: "RECETTE", category: "DONS", amount: 50000, label: "Don du Principal pour la caisse de solidarité", recordedById: treasurer.id },
  ]);

  // Campagne de contribution volontaire
  const [camp] = await db
    .insert(s.campaigns)
    .values({
      title: "Soutien à M. ABENA (hospitalisation)",
      type: "VOLONTAIRE",
      description: "Main levée ouverte à tout le personnel du collège, membres ou non de l'APECOV (art. 11 RI).",
      beneficiaryMemberId: M(12).id,
      amountPerMember: 1000,
      targetAmount: 40000,
      createdById: treasurer.id,
    })
    .returning();
  const campPays = await db
    .insert(s.payments)
    .values(
      [0, 1, 2, 3, 5, 9, 15, 19].map((i, k) => ({
        receiptNumber: `REC-CV-${String(k + 1).padStart(5, "0")}`,
        memberId: M(i).id,
        type: "CONTRIBUTION_VOLONTAIRE" as const,
        method: "ESPECES" as const,
        amount: k % 3 === 0 ? 2000 : 1000,
        campaignId: camp.id,
        paidAt: "2026-11-18",
        recordedById: treasurer.id,
        validatedById: treasurer.id,
      })),
    )
    .returning();
  await db.insert(s.transactions).values(
    campPays.map((p) => ({
      date: p.paidAt,
      direction: "RECETTE" as const,
      category: "CONTRIBUTIONS" as const,
      amount: p.amount,
      label: `Main levée : ${camp.title}`,
      paymentId: p.id,
      recordedById: treasurer.id,
    })),
  );

  // Budget de l'exercice
  const [budget] = await db.insert(s.budgets).values({ fiscalYear: "2025-2026", label: "Budget de l'exercice 2025-2026", status: "VOTE", votedAt: "2025-10-15" }).returning();
  await db.insert(s.budgetLines).values([
    { budgetId: budget.id, direction: "RECETTE", category: "COTISATIONS", label: "Cotisations mensuelles", plannedAmount: 276000 },
    { budgetId: budget.id, direction: "RECETTE", category: "DONS", label: "Dons et subventions", plannedAmount: 100000 },
    { budgetId: budget.id, direction: "RECETTE", category: "AMENDES", label: "Amendes", plannedAmount: 10000 },
    { budgetId: budget.id, direction: "DEPENSE", category: "ASSISTANCE", label: "Assistances aux membres", plannedAmount: 250000 },
    { budgetId: budget.id, direction: "DEPENSE", category: "DELEGATION", label: "Frais de délégations", plannedAmount: 60000 },
    { budgetId: budget.id, direction: "DEPENSE", category: "EVENEMENTS", label: "Fête du personnel", plannedAmount: 90000 },
    { budgetId: budget.id, direction: "DEPENSE", category: "FONCTIONNEMENT", label: "Fonctionnement du secrétariat", plannedAmount: 30000 },
  ]);

  // Réunions, présences, décisions
  const [agMay] = await db
    .insert(s.meetings)
    .values({
      type: "AG_ORDINAIRE",
      title: "Assemblée générale de bilan d'étape",
      scheduledAt: new Date("2026-05-27T14:30:00Z"),
      agenda: "1. Mot du Président\n2. Bilan financier à mi-exercice\n3. Rapport des commissaires aux comptes\n4. Préparation de la fête de fin d'année\n5. Divers",
      status: "TENUE",
      minutes:
        "L'Assemblée générale s'est tenue le mercredi 27 mai 2026 à 15 h 30 en salle des actes du Collège Vogt, sous la présidence de M. Jean-Paul MBALLA.\n\nLe Trésorier a présenté un solde de caisse positif. Les commissaires aux comptes ont validé les comptes du trimestre sans réserve.\n\nLa fête de fin d'année est fixée au 24 juin 2026 ; une contribution de 85 000 F CFA est autorisée sur la caisse.",
      minutesApprovedAt: new Date("2026-06-03T10:00:00Z"),
      createdById: sg.id,
    })
    .returning();
  await db.insert(s.attendances).values(
    memberRows.slice(0, 24).map((m, i) => ({ meetingId: agMay.id, memberId: m.id, status: (i % 7 === 3 ? "EXCUSE" : i % 9 === 8 ? "ABSENT" : "PRESENT") as "PRESENT" | "ABSENT" | "EXCUSE" })),
  );
  const [bexNov] = await db
    .insert(s.meetings)
    .values({
      type: "BEX",
      title: "Réunion mensuelle du Bureau exécutif (novembre)",
      scheduledAt: new Date("2026-11-25T13:00:00Z"),
      agenda: "1. Dossiers d'assistance en cours\n2. Point de trésorerie\n3. Préparation de l'AG de décembre",
      status: "TENUE",
      minutes: "Le BEX a examiné le dossier ASS-2026-0007 et constitué une délégation de quatre membres pour Éséka.",
      createdById: sg.id,
    })
    .returning();
  await db.insert(s.meetings).values({
    type: "AG_ORDINAIRE",
    title: "Assemblée générale de fin de trimestre",
    scheduledAt: new Date("2026-12-16T14:30:00Z"),
    agenda: "1. Rapport d'activités du BEX\n2. Rapport trimestriel des commissaires aux comptes\n3. Adoption du compte rendu de mai\n4. Divers",
    status: "PLANIFIEE",
    createdById: sg.id,
  });
  await db.insert(s.decisions).values([
    { meetingId: agMay.id, text: "Organiser la fête de fin d'année du personnel le 24 juin 2026", responsibleId: M(5).id, dueDate: "2026-06-24", status: "FAIT" },
    { meetingId: agMay.id, text: "Mettre à jour le fichier des membres et collecter les photos pour les cartes de membre", responsibleId: M(2).id, dueDate: "2026-12-31", status: "EN_COURS" },
    { meetingId: bexNov.id, text: "Remettre le compte rendu de la délégation d'Éséka au retour", responsibleId: M(2).id, dueDate: "2026-12-07", status: "A_FAIRE" },
  ]);

  // Élection partielle
  const [elec] = await db
    .insert(s.elections)
    .values({
      title: "Élection partielle d'un commissaire aux comptes",
      description: "Remplacement d'un commissaire aux comptes démissionnaire (art. 9 RI : élection dans un délai de 2 semaines). Mandat jusqu'à la fin de l'exercice.",
      position: "COMMISSAIRE_COMPTES",
      status: "OUVERTE",
      startsAt: new Date(now.getTime() - 86400000),
      endsAt: new Date(now.getTime() + 6 * 86400000),
      createdById: sg.id,
    })
    .returning();
  await db.insert(s.electionCandidates).values([
    { electionId: elec.id, memberId: M(16).id, statement: "Rigueur et transparence dans le suivi des comptes." },
    { electionId: elec.id, memberId: M(17).id, statement: "Contrôles réguliers et rapports trimestriels affichés à temps." },
  ]);

  // Patrimoine mobilier
  await db.insert(s.assets).values([
    { code: "PAT-001", name: "Chaises plastiques", category: "Mobilier", quantity: 60, acquisitionDate: "2022-03-10", value: 180000, condition: "BON", location: "Magasin du collège", custodian: "Secrétaire général" },
    { code: "PAT-002", name: "Bâche 10 × 5 m", category: "Événementiel", quantity: 2, acquisitionDate: "2021-11-02", value: 150000, condition: "MOYEN", location: "Magasin du collège", custodian: "Trésorier" },
    { code: "PAT-003", name: "Sonorisation portable", category: "Équipement", quantity: 1, acquisitionDate: "2024-06-15", value: 95000, condition: "BON", location: "Bureau de l'économat", custodian: "Vice-président" },
    { code: "PAT-004", name: "Coffre-fort", category: "Sécurité", quantity: 1, acquisitionDate: "2019-01-20", value: 120000, condition: "BON", location: "Économat", custodian: "Trésorier" },
  ]);

  // Actualités et événements
  await db.insert(s.posts).values([
    {
      slug: "lancement-plateforme-apecov",
      title: "L'APECOV lance sa plateforme numérique",
      excerpt: "Cotisations, demandes d'assistance et convocations passent désormais par un espace personnel sécurisé.",
      body: "Chaque membre dispose désormais d'un espace personnel. Il y consulte l'état de ses cotisations, télécharge ses reçus, présente sa carte de membre numérique et dépose une demande d'assistance en quelques minutes.\n\nLe Bureau exécutif suit les dossiers en temps réel, avec un compte à rebours sur le délai de 48 heures ouvrables prévu par l'article 12 du règlement intérieur.\n\nPour obtenir vos identifiants, adressez-vous au Secrétariat général.",
      isPublic: true,
      pinned: true,
      publishedAt: new Date("2026-11-20T08:00:00Z"),
      authorId: sg.id,
    },
    {
      slug: "fete-fin-annee-2026",
      title: "Retour sur la fête de fin d'année du personnel",
      excerpt: "Le 24 juin, le personnel du Collège Vogt s'est retrouvé autour d'un repas offert par l'association.",
      body: "La fête de fin d'année a réuni le personnel enseignant et administratif dans la cour d'honneur du collège. Le Principal, Président d'honneur de l'Assemblée générale, a remercié les membres pour leur engagement tout au long de l'année scolaire.",
      isPublic: true,
      publishedAt: new Date("2026-06-26T08:00:00Z"),
      authorId: sg.id,
    },
    {
      slug: "rappel-cotisations-decembre",
      title: "Rappel : cotisations du premier trimestre",
      excerpt: "Les membres en retard sont invités à régulariser avant l'AG du 16 décembre.",
      body: "Seuls les membres en règle peuvent voter et bénéficier de l'assistance prévue par le règlement intérieur. Les paiements par Orange Money et MTN Mobile Money peuvent être déclarés directement depuis l'espace membre.",
      isPublic: false,
      publishedAt: new Date("2026-11-26T08:00:00Z"),
      authorId: sg.id,
    },
  ]);
  await db.insert(s.events).values([
    { title: "Assemblée générale de fin de trimestre", startsAt: new Date("2026-12-16T14:30:00Z"), location: "Salle des actes, Collège Vogt", isPublic: true, description: "Rapport d'activités du BEX et rapport des commissaires aux comptes." },
    { title: "Arbre de Noël des enfants du personnel", startsAt: new Date("2026-12-19T09:00:00Z"), location: "Cour d'honneur du Collège Vogt", isPublic: true },
    { title: "Messe d'action de grâce de l'APECOV", startsAt: new Date("2027-01-23T07:00:00Z"), location: "Chapelle du Collège Vogt", isPublic: true },
  ]);

  await db.insert(s.membershipRequests).values({
    firstName: "Nadège",
    lastName: "MBARGA",
    phone: "6 99 12 34 56",
    email: "nadege.mbarga@example.cm",
    collegeFunction: "Enseignante de chimie (recrutée en septembre 2026)",
    message: "Je souhaite adhérer à l'APECOV.",
  });
  await db.insert(s.contactMessages).values({
    name: "Ancien élève (promotion 2005)",
    email: "ancien@example.cm",
    subject: "Don pour la caisse de solidarité",
    message: "Bonjour, je souhaite faire un don à l'association. Quelle est la procédure ?",
  });

  console.log(`[seed] Démonstration prête : ${memberRows.length} membres, ${inserted.length + campPays.length} paiements.`);
}

async function main() {
  await seedSettings();
  await seedLegal();
  await seedAdmin();
  if ((process.env.SEED_DEMO ?? "false").toLowerCase() === "true") await seedDemo();
  await client.end();
  console.log("[seed] Terminé.");
}

main().catch(async (err) => {
  // Pas de console.error(err) : le texte de requête Drizzle contiendrait les paramètres (empreinte du mot de passe).
  console.error(`[seed] ÉCHEC : ${explainDatabaseError(err)}.`);
  await client.end({ timeout: 1 }).catch(() => {});
  process.exit(1);
});
