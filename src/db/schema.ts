import {
  bigserial,
  pgTable,
  pgEnum,
  uuid,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
  customType,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

/* ------------------------------------------------------------------ */
/* Types utilitaires                                                   */
/* ------------------------------------------------------------------ */

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Énumérations                                                        */
/* ------------------------------------------------------------------ */

export const roleEnum = pgEnum("role", [
  "SUPER_ADMIN",
  "PRESIDENT",
  "VICE_PRESIDENT",
  "SECRETAIRE_GENERAL",
  "SECRETAIRE_ADJOINT",
  "TRESORIER",
  "COMMISSAIRE_COMPTES",
  "CONTROLEUR",
  "MEMBRE",
]);

export const memberCategoryEnum = pgEnum("member_category", ["HONNEUR", "ORDINAIRE", "SYMPATHISANT"]);
export const memberStatusEnum = pgEnum("member_status", [
  "ACTIF",
  "SUSPENDU",
  "DEMISSIONNAIRE",
  "RADIE",
  "PARTI",
  "DECEDE",
]);
export const genderEnum = pgEnum("gender", ["M", "F"]);
export const relationEnum = pgEnum("family_relation", ["CONJOINT", "ENFANT", "PERE", "MERE", "AUTRE"]);

export const positionEnum = pgEnum("position", [
  "PRESIDENT",
  "VICE_PRESIDENT",
  "SECRETAIRE_GENERAL",
  "SECRETAIRE_ADJOINT",
  "TRESORIER",
  "COMMISSAIRE_COMPTES",
  "COMMISSION_CONTROLE",
  "CONSEILLER",
  "DELEGUE",
  "CHARGE_MISSION",
]);

export const paymentTypeEnum = pgEnum("payment_type", [
  "COTISATION",
  "CONTRIBUTION_VOLONTAIRE",
  "CONTRIBUTION_SPECIALE",
  "AMENDE",
  "ADHESION",
  "DON",
  "AUTRE",
]);
export const paymentMethodEnum = pgEnum("payment_method", [
  "ESPECES",
  "ORANGE_MONEY",
  "MTN_MOMO",
  "VIREMENT",
  "RETENUE_SALAIRE",
  "CHEQUE",
]);
export const paymentStatusEnum = pgEnum("payment_status", ["VALIDE", "EN_ATTENTE", "REJETE"]);

export const txDirectionEnum = pgEnum("tx_direction", ["RECETTE", "DEPENSE"]);
export const txCategoryEnum = pgEnum("tx_category", [
  "COTISATIONS",
  "CONTRIBUTIONS",
  "AMENDES",
  "ADHESIONS",
  "DONS",
  "ASSISTANCE",
  "DELEGATION",
  "FONCTIONNEMENT",
  "PATRIMOINE",
  "EVENEMENTS",
  "AUTRE",
]);

export const orderStatusEnum = pgEnum("order_status", ["BROUILLON", "SOUMIS", "APPROUVE", "PAYE", "REJETE", "ANNULE"]);

export const campaignTypeEnum = pgEnum("campaign_type", ["VOLONTAIRE", "SPECIALE", "BONNE_SEPARATION"]);
export const campaignStatusEnum = pgEnum("campaign_status", ["OUVERTE", "CLOTUREE"]);

export const assistanceTypeEnum = pgEnum("assistance_type", [
  "DECES_MEMBRE",
  "DECES_CONJOINT",
  "DECES_ENFANT",
  "DECES_PARENT",
  "NAISSANCE",
  "MARIAGE",
  "ORDINATION",
  "MALADIE",
  "AUTRE",
]);
export const assistanceStatusEnum = pgEnum("assistance_status", ["SOUMIS", "EN_ETUDE", "APPROUVE", "REJETE", "VERSE"]);

export const meetingTypeEnum = pgEnum("meeting_type", ["AG_ORDINAIRE", "AG_EXTRAORDINAIRE", "BEX", "EMI", "COMMISSION", "AUTRE"]);
export const meetingStatusEnum = pgEnum("meeting_status", ["PLANIFIEE", "TENUE", "ANNULEE"]);
export const attendanceEnum = pgEnum("attendance_status", ["PRESENT", "ABSENT", "EXCUSE"]);
export const decisionStatusEnum = pgEnum("decision_status", ["A_FAIRE", "EN_COURS", "FAIT", "ABANDONNE"]);

export const electionStatusEnum = pgEnum("election_status", ["BROUILLON", "OUVERTE", "CLOTUREE"]);

export const fineStatusEnum = pgEnum("fine_status", ["IMPAYEE", "PAYEE", "ANNULEE"]);
export const sanctionTypeEnum = pgEnum("sanction_type", [
  "AVERTISSEMENT",
  "RETENUE_SOURCE",
  "SUSPENSION_BEX",
  "DECHEANCE",
  "SUSPENSION_MEMBRE",
  "RADIATION",
]);

export const docCategoryEnum = pgEnum("doc_category", [
  "STATUTS",
  "REGLEMENT",
  "PROCES_VERBAL",
  "RAPPORT_CAC",
  "RAPPORT_FINANCIER",
  "CORRESPONDANCE",
  "JUSTIFICATIF",
  "AUTRE",
]);
export const visibilityEnum = pgEnum("visibility", ["PUBLIC", "MEMBRES", "BUREAU"]);

export const assetConditionEnum = pgEnum("asset_condition", ["NEUF", "BON", "MOYEN", "MAUVAIS", "HORS_SERVICE"]);
export const requestStatusEnum = pgEnum("request_status", ["EN_ATTENTE", "ACCEPTEE", "REFUSEE"]);
export const requestTypeEnum = pgEnum("request_type", ["ADHESION", "READMISSION"]);
export const legalDocEnum = pgEnum("legal_doc", ["STATUTS", "REGLEMENT"]);
export const deviceEnum = pgEnum("device_type", ["MOBILE", "TABLETTE", "ORDINATEUR"]);

/* ------------------------------------------------------------------ */
/* Membres et organisation                                             */
/* ------------------------------------------------------------------ */

export const emiTeams = pgTable("emi_teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull().unique(),
  description: text("description"),
  captainId: uuid("captain_id"),
  viceCaptainId: uuid("vice_captain_id"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const members = pgTable(
  "members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matricule: varchar("matricule", { length: 20 }).notNull().unique(),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    gender: genderEnum("gender"),
    birthDate: date("birth_date"),
    phone: varchar("phone", { length: 30 }),
    whatsapp: varchar("whatsapp", { length: 30 }),
    email: varchar("email", { length: 190 }),
    address: varchar("address", { length: 255 }),
    collegeFunction: varchar("college_function", { length: 120 }),
    department: varchar("department", { length: 120 }),
    category: memberCategoryEnum("category").notNull().default("ORDINAIRE"),
    status: memberStatusEnum("status").notNull().default("ACTIF"),
    joinDate: date("join_date").notNull(),
    leftDate: date("left_date"),
    emiTeamId: uuid("emi_team_id").references(() => emiTeams.id, { onDelete: "set null" }),
    emergencyContact: varchar("emergency_contact", { length: 190 }),
    cardToken: varchar("card_token", { length: 64 }).notNull().unique(),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("members_name_idx").on(t.lastName, t.firstName), index("members_status_idx").on(t.status)],
);

export const familyMembers = pgTable("family_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  relation: relationEnum("relation").notNull(),
  fullName: varchar("full_name", { length: 190 }).notNull(),
  birthDate: date("birth_date"),
  isDeceased: boolean("is_deceased").notNull().default(false),
  createdAt: createdAt(),
});

export const mandates = pgTable(
  "mandates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    position: positionEnum("position").notNull(),
    title: varchar("title", { length: 120 }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("mandates_active_idx").on(t.isActive)],
);

/* ------------------------------------------------------------------ */
/* Comptes, sessions, sécurité                                         */
/* ------------------------------------------------------------------ */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 190 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("MEMBRE"),
  memberId: uuid("member_id")
    .unique()
    .references(() => members.id, { onDelete: "set null" }),
  displayName: varchar("display_name", { length: 190 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  totpSecretEnc: text("totp_secret_enc"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  recoveryCodes: jsonb("recovery_codes").$type<string[]>(),
  failedLoginCount: integer("failed_login_count").notNull().default(0),
  lockedUntil: ts("locked_until"),
  lastLoginAt: ts("last_login_at"),
  passwordChangedAt: ts("password_changed_at").notNull().defaultNow(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey(), // SHA-256 du jeton
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    twoFactorPending: boolean("two_factor_pending").notNull().default(false),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: varchar("id", { length: 64 }).primaryKey(), // SHA-256 du jeton
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdById: uuid("created_by_id"),
  createdAt: createdAt(),
});

export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 190 }).primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: ts("reset_at").notNull(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    userLabel: varchar("user_label", { length: 190 }),
    action: varchar("action", { length: 80 }).notNull(),
    entity: varchar("entity", { length: 60 }),
    entityId: varchar("entity_id", { length: 64 }),
    details: jsonb("details").$type<Record<string, unknown>>(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    createdAt: createdAt(),
    /** Ordre d'insertion et sceau HMAC chaîné (journal infalsifiable sans APP_SECRET). */
    seq: bigserial("seq", { mode: "number" }).notNull(),
    prevHash: varchar("prev_hash", { length: 64 }),
    chainHash: varchar("chain_hash", { length: 64 }),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_entity_idx").on(t.entity, t.entityId), uniqueIndex("audit_seq_idx").on(t.seq)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 190 }).notNull(),
    body: text("body"),
    link: varchar("link", { length: 255 }),
    readAt: ts("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index("notif_user_idx").on(t.userId, t.readAt)],
);

export const settings = pgTable("settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* Finances                                                            */
/* ------------------------------------------------------------------ */

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 190 }).notNull(),
  type: campaignTypeEnum("type").notNull(),
  description: text("description"),
  beneficiaryMemberId: uuid("beneficiary_member_id").references(() => members.id, { onDelete: "set null" }),
  beneficiaryName: varchar("beneficiary_name", { length: 190 }),
  amountPerMember: integer("amount_per_member"),
  targetAmount: integer("target_amount"),
  status: campaignStatusEnum("status").notNull().default("OUVERTE"),
  assistanceId: uuid("assistance_id"),
  openedAt: ts("opened_at").notNull().defaultNow(),
  closedAt: ts("closed_at"),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const fines = pgTable("fines", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  reason: varchar("reason", { length: 255 }).notNull(),
  amount: integer("amount").notNull(),
  status: fineStatusEnum("status").notNull().default("IMPAYEE"),
  issuedAt: date("issued_at").notNull(),
  meetingId: uuid("meeting_id"),
  assistanceId: uuid("assistance_id"),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiptNumber: varchar("receipt_number", { length: 30 }).unique(),
    memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }),
    payerName: varchar("payer_name", { length: 190 }),
    type: paymentTypeEnum("type").notNull(),
    method: paymentMethodEnum("method").notNull(),
    status: paymentStatusEnum("status").notNull().default("VALIDE"),
    amount: integer("amount").notNull(),
    period: varchar("period", { length: 7 }), // AAAA-MM pour les cotisations
    reference: varchar("reference", { length: 120 }),
    campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "set null" }),
    fineId: uuid("fine_id").references(() => fines.id, { onDelete: "set null" }),
    paidAt: date("paid_at").notNull(),
    notes: varchar("notes", { length: 500 }),
    recordedById: uuid("recorded_by_id").references(() => users.id, { onDelete: "set null" }),
    validatedById: uuid("validated_by_id").references(() => users.id, { onDelete: "set null" }),
    validatedAt: ts("validated_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("payments_member_idx").on(t.memberId, t.type),
    index("payments_period_idx").on(t.period),
    uniqueIndex("payments_member_period_uq")
      .on(t.memberId, t.period)
      .where(sql`type = 'COTISATION' and status <> 'REJETE'`),
  ],
);

export const paymentOrders = pgTable("payment_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: varchar("number", { length: 30 }).notNull().unique(),
  beneficiary: varchar("beneficiary", { length: 190 }).notNull(),
  purpose: varchar("purpose", { length: 500 }).notNull(),
  amount: integer("amount").notNull(),
  category: txCategoryEnum("category").notNull(),
  status: orderStatusEnum("status").notNull().default("BROUILLON"),
  assistanceId: uuid("assistance_id"),
  delegationId: uuid("delegation_id"),
  budgetLineId: uuid("budget_line_id"),
  odReference: varchar("od_reference", { length: 120 }), // O.D. du Principal
  rejectionReason: varchar("rejection_reason", { length: 500 }),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  submittedAt: ts("submitted_at"),
  approvedAt: ts("approved_at"),
  paidAt: ts("paid_at"),
  paidById: uuid("paid_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orderSignatures = pgTable(
  "order_signatures",
  {
    orderId: uuid("order_id")
      .notNull()
      .references(() => paymentOrders.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull(),
    signedAt: ts("signed_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.orderId, t.userId] })],
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    date: date("date").notNull(),
    direction: txDirectionEnum("direction").notNull(),
    category: txCategoryEnum("category").notNull(),
    amount: integer("amount").notNull(),
    label: varchar("label", { length: 255 }).notNull(),
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => paymentOrders.id, { onDelete: "set null" }),
    recordedById: uuid("recorded_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("tx_date_idx").on(t.date)],
);

export const budgets = pgTable("budgets", {
  id: uuid("id").primaryKey().defaultRandom(),
  fiscalYear: varchar("fiscal_year", { length: 9 }).notNull().unique(), // ex. 2025-2026
  label: varchar("label", { length: 190 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("PROJET"), // PROJET | VOTE | CLOTURE
  votedAt: date("voted_at"),
  createdAt: createdAt(),
});

export const budgetLines = pgTable("budget_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  budgetId: uuid("budget_id")
    .notNull()
    .references(() => budgets.id, { onDelete: "cascade" }),
  direction: txDirectionEnum("direction").notNull(),
  category: txCategoryEnum("category").notNull(),
  label: varchar("label", { length: 190 }).notNull(),
  plannedAmount: integer("planned_amount").notNull(),
});

/* ------------------------------------------------------------------ */
/* Solidarité : assistances et délégations                             */
/* ------------------------------------------------------------------ */

export const assistanceRequests = pgTable(
  "assistance_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: varchar("reference", { length: 30 }).notNull().unique(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    type: assistanceTypeEnum("type").notNull(),
    concernedPerson: varchar("concerned_person", { length: 190 }),
    eventDate: date("event_date").notNull(),
    location: varchar("location", { length: 190 }),
    outsideYaounde: boolean("outside_yaounde").notNull().default(false),
    description: text("description"),
    status: assistanceStatusEnum("status").notNull().default("SOUMIS"),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
    dueAt: ts("due_at").notNull(),
    decidedAt: ts("decided_at"),
    decidedById: uuid("decided_by_id").references(() => users.id, { onDelete: "set null" }),
    seniorityYears: integer("seniority_years"),
    amountProposed: integer("amount_proposed"),
    amountApproved: integer("amount_approved"),
    decisionNote: varchar("decision_note", { length: 500 }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("assist_status_idx").on(t.status)],
);

export const delegations = pgTable("delegations", {
  id: uuid("id").primaryKey().defaultRandom(),
  assistanceId: uuid("assistance_id").references(() => assistanceRequests.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 190 }).notNull(),
  destination: varchar("destination", { length: 190 }).notNull(),
  departureDate: date("departure_date").notNull(),
  leaderId: uuid("leader_id").references(() => members.id, { onDelete: "set null" }),
  budget: integer("budget").notNull().default(0),
  amountSpent: integer("amount_spent"),
  report: text("report"),
  reportedAt: ts("reported_at"),
  createdAt: createdAt(),
});

export const delegationMembers = pgTable(
  "delegation_members",
  {
    delegationId: uuid("delegation_id")
      .notNull()
      .references(() => delegations.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.delegationId, t.memberId] })],
);

export const attachments = pgTable("attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerType: varchar("owner_type", { length: 40 }).notNull(), // assistance | payment | order | meeting
  ownerId: uuid("owner_id").notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  size: integer("size").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  data: bytea("data").notNull(),
  uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/* ------------------------------------------------------------------ */
/* Vie associative                                                     */
/* ------------------------------------------------------------------ */

export const meetings = pgTable("meetings", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: meetingTypeEnum("type").notNull(),
  title: varchar("title", { length: 190 }).notNull(),
  scheduledAt: ts("scheduled_at").notNull(),
  location: varchar("location", { length: 190 }).notNull().default("Collège Vogt"),
  agenda: text("agenda"),
  status: meetingStatusEnum("status").notNull().default("PLANIFIEE"),
  minutes: text("minutes"),
  minutesApprovedAt: ts("minutes_approved_at"),
  moderatorId: uuid("moderator_id").references(() => members.id, { onDelete: "set null" }),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const attendances = pgTable(
  "attendances",
  {
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    status: attendanceEnum("status").notNull(),
  },
  (t) => [primaryKey({ columns: [t.meetingId, t.memberId] })],
);

export const decisions = pgTable("decisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  meetingId: uuid("meeting_id").references(() => meetings.id, { onDelete: "cascade" }),
  text: varchar("text", { length: 1000 }).notNull(),
  responsibleId: uuid("responsible_id").references(() => members.id, { onDelete: "set null" }),
  dueDate: date("due_date"),
  status: decisionStatusEnum("status").notNull().default("A_FAIRE"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const elections = pgTable("elections", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 190 }).notNull(),
  description: text("description"),
  position: positionEnum("position"),
  status: electionStatusEnum("status").notNull().default("BROUILLON"),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  onlyInGoodStanding: boolean("only_in_good_standing").notNull().default(true),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const electionCandidates = pgTable("election_candidates", {
  id: uuid("id").primaryKey().defaultRandom(),
  electionId: uuid("election_id")
    .notNull()
    .references(() => elections.id, { onDelete: "cascade" }),
  memberId: uuid("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  statement: varchar("statement", { length: 1000 }),
});

/** Bulletins anonymes : aucun lien avec le votant. */
export const electionBallots = pgTable("election_ballots", {
  id: uuid("id").primaryKey().defaultRandom(),
  electionId: uuid("election_id")
    .notNull()
    .references(() => elections.id, { onDelete: "cascade" }),
  candidateId: uuid("candidate_id").references(() => electionCandidates.id, { onDelete: "cascade" }), // null = vote blanc
  castAt: date("cast_at").notNull(),
});

/** Registre d'émargement : qui a voté, sans le choix. */
export const electionVoters = pgTable(
  "election_voters",
  {
    electionId: uuid("election_id")
      .notNull()
      .references(() => elections.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    votedAt: ts("voted_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.electionId, t.userId] })],
);

export const sanctions = pgTable("sanctions", {
  id: uuid("id").primaryKey().defaultRandom(),
  memberId: uuid("member_id")
    .notNull()
    .references(() => members.id, { onDelete: "cascade" }),
  type: sanctionTypeEnum("type").notNull(),
  reason: varchar("reason", { length: 1000 }).notNull(),
  decidedBy: varchar("decided_by", { length: 60 }).notNull(), // AG | BEX
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
  amount: integer("amount"),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 190 }).notNull(),
  category: docCategoryEnum("category").notNull(),
  description: varchar("description", { length: 500 }),
  visibility: visibilityEnum("visibility").notNull().default("MEMBRES"),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  size: integer("size").notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  data: bytea("data").notNull(),
  uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const assets = pgTable("assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 30 }).notNull().unique(),
  name: varchar("name", { length: 190 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  acquisitionDate: date("acquisition_date"),
  value: integer("value"),
  condition: assetConditionEnum("condition").notNull().default("BON"),
  location: varchar("location", { length: 190 }),
  custodian: varchar("custodian", { length: 190 }),
  notes: varchar("notes", { length: 500 }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const posts = pgTable("posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 200 }).notNull().unique(),
  title: varchar("title", { length: 190 }).notNull(),
  excerpt: varchar("excerpt", { length: 400 }),
  body: text("body").notNull(),
  isPublic: boolean("is_public").notNull().default(true),
  pinned: boolean("pinned").notNull().default(false),
  publishedAt: ts("published_at"),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 190 }).notNull(),
  description: varchar("description", { length: 1000 }),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at"),
  location: varchar("location", { length: 190 }),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: createdAt(),
});

export const membershipRequests = pgTable("membership_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: requestTypeEnum("type").notNull().default("ADHESION"),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 190 }),
  phone: varchar("phone", { length: 30 }).notNull(),
  collegeFunction: varchar("college_function", { length: 120 }).notNull(),
  category: memberCategoryEnum("category").notNull().default("ORDINAIRE"),
  message: varchar("message", { length: 1500 }),
  status: requestStatusEnum("status").notNull().default("EN_ATTENTE"),
  processedById: uuid("processed_by_id").references(() => users.id, { onDelete: "set null" }),
  processedAt: ts("processed_at"),
  createdAt: createdAt(),
});

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 150 }).notNull(),
  email: varchar("email", { length: 190 }),
  phone: varchar("phone", { length: 30 }),
  subject: varchar("subject", { length: 190 }).notNull(),
  message: varchar("message", { length: 3000 }).notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: createdAt(),
});

export const legalArticles = pgTable(
  "legal_articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    doc: legalDocEnum("doc").notNull(),
    section: varchar("section", { length: 255 }), // Titre / Chapitre
    number: varchar("number", { length: 20 }).notNull(),
    heading: varchar("heading", { length: 255 }),
    body: text("body").notNull(),
    isComplete: boolean("is_complete").notNull().default(true),
    sortOrder: integer("sort_order").notNull(),
    updatedById: uuid("updated_by_id").references(() => users.id, { onDelete: "set null" }),
    updatedAt: updatedAt(),
  },
  (t) => [index("legal_doc_idx").on(t.doc, t.sortOrder)],
);

/**
 * Mesure d'audience sans cookie traceur : une ligne par page vue de la vitrine, uniquement si le
 * visiteur a accepté la mesure. Aucune adresse IP n'est stockée ; visitor_hash est une empreinte
 * SHA-256 (IP + navigateur + sel renouvelé chaque jour), impossible à relier d'un jour à l'autre.
 */
export const pageViews = pgTable(
  "page_views",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    day: date("day").notNull(),
    path: varchar("path", { length: 300 }).notNull(),
    referrerHost: varchar("referrer_host", { length: 190 }),
    device: deviceEnum("device").notNull(),
    visitorHash: varchar("visitor_hash", { length: 64 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("page_views_day_idx").on(t.day), index("page_views_path_idx").on(t.path)],
);

/* ------------------------------------------------------------------ */
/* Relations (requêtes relationnelles Drizzle)                         */
/* ------------------------------------------------------------------ */

export const membersRelations = relations(members, ({ one, many }) => ({
  emiTeam: one(emiTeams, { fields: [members.emiTeamId], references: [emiTeams.id] }),
  family: many(familyMembers),
  mandates: many(mandates),
  payments: many(payments),
  user: one(users, { fields: [members.id], references: [users.memberId] }),
}));
export const familyRelations = relations(familyMembers, ({ one }) => ({
  member: one(members, { fields: [familyMembers.memberId], references: [members.id] }),
}));
export const mandatesRelations = relations(mandates, ({ one }) => ({
  member: one(members, { fields: [mandates.memberId], references: [members.id] }),
}));
export const usersRelations = relations(users, ({ one }) => ({
  member: one(members, { fields: [users.memberId], references: [members.id] }),
}));
export const paymentsRelations = relations(payments, ({ one }) => ({
  member: one(members, { fields: [payments.memberId], references: [members.id] }),
  campaign: one(campaigns, { fields: [payments.campaignId], references: [campaigns.id] }),
}));
export const emiRelations = relations(emiTeams, ({ many }) => ({
  members: many(members),
}));
