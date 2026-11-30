import { getCurrentUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { activeMembersWithStanding } from "@/lib/standing";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/format";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "members:read")) return new Response("Accès refusé", { status: 403 });
  const list = await activeMembersWithStanding();
  const csv = toCsv(
    ["Matricule", "Nom", "Prénom(s)", "Fonction", "Catégorie", "Statut", "Date d'entrée", "Téléphone", "En règle", "Mois impayés", "Arriérés (F CFA)"],
    list.map((m) => [
      m.matricule, m.lastName, m.firstName, m.collegeFunction ?? "", CATEGORY_LABELS[m.category], STATUS_LABELS[m.status], m.joinDate, m.phone ?? "",
      m.standing.inGoodStanding ? "Oui" : "Non", m.standing.unpaidPeriods.length, m.standing.arrearsAmount,
    ]),
  );
  await audit(user, "member.export_csv", "member", null, { rows: list.length });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="membres-apecov-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
