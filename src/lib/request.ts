import "server-only";
import { headers } from "next/headers";
import { clientIp } from "./client-ip";

export async function requestMeta(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers();
  const userAgent = (h.get("user-agent") ?? "inconnu").slice(0, 255);
  return { ip: clientIp(h), userAgent };
}
