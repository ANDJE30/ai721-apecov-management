import { cookies, headers } from "next/headers";
import { lt } from "drizzle-orm";
import { db } from "@/db";
import { pageViews } from "@/db/schema";
import { deviceFromUa, isBot, normalizePath, referrerHost, visitorHash } from "@/lib/audience";
import { clientIp } from "@/lib/client-ip";
import { CONSENT_COOKIE } from "@/lib/consent";
import { rateLimit } from "@/lib/rate-limit";
import { todayIso } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Enregistre une page vue de la vitrine, seulement si le visiteur a accepté la mesure d'audience. */
export async function POST(req: Request) {
  const noContent = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const jar = await cookies();
  if (jar.get(CONSENT_COOKIE)?.value !== "accepte") return noContent;
  const h = await headers();
  const ua = (h.get("user-agent") ?? "").slice(0, 300);
  if (isBot(ua)) return noContent;
  // Requête de la même origine uniquement.
  const origin = h.get("origin");
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  if (origin && new URL(origin).host !== host) return noContent;
  let body: { path?: unknown; referrer?: unknown } = {};
  try {
    const text = await req.text();
    if (text.length > 2000) return noContent;
    body = JSON.parse(text);
  } catch {
    return noContent;
  }
  const path = normalizePath(body.path);
  if (!path) return noContent;
  const ip = clientIp(h);
  if (!(await rateLimit(`audience:${ip}`, 300, 3600))) return noContent;
  const day = todayIso();
  await db.insert(pageViews).values({
    day,
    path,
    referrerHost: referrerHost(typeof body.referrer === "string" ? body.referrer : null, host.split(":")[0]),
    device: deviceFromUa(ua),
    visitorHash: visitorHash(ip, ua, day, process.env.APP_SECRET ?? "apecov"),
  });
  // Purge occasionnelle au-delà de 13 mois (durée de conservation annoncée).
  if (Math.random() < 0.01) {
    const limit = new Date();
    limit.setMonth(limit.getMonth() - 13);
    await db.delete(pageViews).where(lt(pageViews.day, limit.toISOString().slice(0, 10)));
  }
  return noContent;
}
