export const ROLES = [
  "SUPER_ADMIN",
  "PRESIDENT",
  "VICE_PRESIDENT",
  "SECRETAIRE_GENERAL",
  "SECRETAIRE_ADJOINT",
  "TRESORIER",
  "COMMISSAIRE_COMPTES",
  "CONTROLEUR",
  "MEMBRE",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Administrateur technique",
  PRESIDENT: "Président exécutif",
  VICE_PRESIDENT: "Vice-président exécutif",
  SECRETAIRE_GENERAL: "Secrétaire général",
  SECRETAIRE_ADJOINT: "Secrétaire général adjoint",
  TRESORIER: "Trésorier",
  COMMISSAIRE_COMPTES: "Commissaire aux comptes",
  CONTROLEUR: "Membre de la commission de contrôle",
  MEMBRE: "Membre",
};

export const PERMISSIONS = [
  "bureau:access",
  "members:read",
  "members:write",
  "members:delete",
  "dues:read",
  "dues:write",
  "dues:validate",
  "finance:read",
  "finance:write",
  "orders:create",
  "orders:sign",
  "orders:pay",
  "budget:write",
  "campaigns:write",
  "assistance:read",
  "assistance:process",
  "meetings:write",
  "elections:manage",
  "discipline:read",
  "discipline:write",
  "documents:write",
  "documents:bureau",
  "assets:read",
  "assets:write",
  "content:write",
  "requests:process",
  "reports:read",
  "users:manage",
  "settings:write",
  "audit:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL = [...PERMISSIONS];
const READ_ONLY_AUDIT: Permission[] = [
  "bureau:access",
  "members:read",
  "dues:read",
  "finance:read",
  "assistance:read",
  "discipline:read",
  "documents:bureau",
  "assets:read",
  "reports:read",
];

const MATRIX: Record<Role, Permission[]> = {
  SUPER_ADMIN: ALL,
  PRESIDENT: ALL.filter((p) => p !== "users:manage" && p !== "settings:write"),
  VICE_PRESIDENT: ALL.filter((p) => !["users:manage", "settings:write", "members:delete"].includes(p)),
  SECRETAIRE_GENERAL: [
    "bureau:access",
    "members:read",
    "members:write",
    "dues:read",
    "finance:read",
    "assistance:read",
    "meetings:write",
    "elections:manage",
    "discipline:read",
    "discipline:write",
    "documents:write",
    "documents:bureau",
    "assets:read",
    "assets:write",
    "content:write",
    "requests:process",
    "reports:read",
    "users:manage",
    "audit:read",
  ],
  SECRETAIRE_ADJOINT: [
    "bureau:access",
    "members:read",
    "members:write",
    "dues:read",
    "finance:read",
    "assistance:read",
    "meetings:write",
    "discipline:read",
    "documents:write",
    "documents:bureau",
    "assets:read",
    "content:write",
    "requests:process",
    "reports:read",
  ],
  TRESORIER: [
    "bureau:access",
    "members:read",
    "dues:read",
    "dues:write",
    "dues:validate",
    "finance:read",
    "finance:write",
    "orders:create",
    "orders:sign",
    "orders:pay",
    "budget:write",
    "campaigns:write",
    "assistance:read",
    "discipline:read",
    "documents:bureau",
    "documents:write",
    "assets:read",
    "reports:read",
  ],
  COMMISSAIRE_COMPTES: [...READ_ONLY_AUDIT, "audit:read"],
  CONTROLEUR: READ_ONLY_AUDIT,
  MEMBRE: [],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function permissionsFor(role: Role): Permission[] {
  return MATRIX[role];
}

/** Rôles habilités à signer un ordre de paiement (double signature). */
export const ORDER_SIGNER_ROLES: Role[] = ["PRESIDENT", "VICE_PRESIDENT", "TRESORIER"];
