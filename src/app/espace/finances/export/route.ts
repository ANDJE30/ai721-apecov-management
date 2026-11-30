import { and, asc, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { TX_CATEGORY_LABELS } from "@/lib/format";
import { toCsv } from "@/lib/csv";
import { audit } from "@/lib/audit";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "finance:read")) return new Response("Accès refusé", { status: 403 });
  const url = new URL(req.url);
  const ok = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
  const du = ok(url.searchParams.get("du"));
  const au = ok(url.searchParams.get("au"));
  const rows = await db
    .select()
    .from(transactions)
    .where(and(du ? gte(transactions.date, du) : undefined, au ? lte(transactions.date, au) : undefined))
    .orderBy(asc(transactions.date));
  let balance = 0;
  const csv = toCsv(
    ["Date", "Libellé", "Catégorie", "Recette", "Dépense", "Solde cumulé"],
    rows.map((t) => {
      balance += t.direction === "RECETTE" ? t.amount : -t.amount;
      return [t.date, t.label, TX_CATEGORY_LABELS[t.category], t.direction === "RECETTE" ? t.amount : "", t.direction === "DEPENSE" ? t.amount : "", balance];
    }),
  );
  await audit(user, "finance.export_csv", "transaction", null, { rows: rows.length, du, au });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="journal-caisse-apecov-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
