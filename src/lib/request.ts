import "server-only";
import { headers } from "next/headers";

export async function requestMeta(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = (h.get("x-real-ip") ?? forwarded ?? "0.0.0.0").slice(0, 64);
  const userAgent = (h.get("user-agent") ?? "inconnu").slice(0, 255);
  return { ip, userAgent };
}
