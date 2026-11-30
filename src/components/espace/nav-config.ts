import type { Permission } from "@/lib/auth/permissions";

export type NavItem = { href: string; label: string; icon: string; perm?: Permission; anyPerm?: Permission[]; memberOnly?: boolean };
export type NavSection = { title: string; items: NavItem[] };

export const NAV: NavSection[] = [
  {
    title: "Général",
    items: [
      { href: "/espace", label: "Tableau de bord", icon: "home" },
      { href: "/espace/profil", label: "Mon espace membre", icon: "user", memberOnly: true },
      { href: "/espace/notifications", label: "Notifications", icon: "bell" },
    ],
  },
  {
    title: "Vie associative",
    items: [
      { href: "/espace/membres", label: "Membres", icon: "users", perm: "members:read" },
      { href: "/espace/bureau", label: "Bureau et EMI", icon: "landmark", perm: "members:read" },
      { href: "/espace/reunions", label: "Réunions", icon: "calendar" },
      { href: "/espace/elections", label: "Élections", icon: "vote" },
    ],
  },
  {
    title: "Finances",
    items: [
      { href: "/espace/cotisations", label: "Cotisations", icon: "wallet", perm: "dues:read" },
      { href: "/espace/finances", label: "Trésorerie", icon: "banknote", perm: "finance:read" },
      { href: "/espace/contributions", label: "Mains levées", icon: "hand-coins", perm: "finance:read" },
    ],
  },
  {
    title: "Solidarité",
    items: [
      { href: "/espace/assistances", label: "Assistances", icon: "heart" },
      { href: "/espace/discipline", label: "Amendes et sanctions", icon: "gavel", perm: "discipline:read" },
    ],
  },
  {
    title: "Ressources",
    items: [
      { href: "/espace/documents", label: "Documents", icon: "folder" },
      { href: "/espace/patrimoine", label: "Patrimoine", icon: "package", perm: "assets:read" },
      { href: "/espace/rapports", label: "Rapports", icon: "chart", perm: "reports:read" },
      { href: "/espace/audience", label: "Audience du site", icon: "activity", anyPerm: ["reports:read", "content:write"] },
    ],
  },
  {
    title: "Administration",
    items: [
      { href: "/espace/communication", label: "Communication", icon: "megaphone", anyPerm: ["content:write", "requests:process"] },
      { href: "/espace/textes", label: "Textes officiels", icon: "scroll", perm: "content:write" },
      { href: "/espace/administration/utilisateurs", label: "Comptes et rôles", icon: "key", perm: "users:manage" },
      { href: "/espace/administration/parametres", label: "Paramètres", icon: "settings", perm: "settings:write" },
      { href: "/espace/administration/audit", label: "Journal d'audit", icon: "shield", perm: "audit:read" },
    ],
  },
];
