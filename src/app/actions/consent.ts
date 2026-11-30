"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { CONSENT_COOKIE, CONSENT_MAX_AGE } from "@/lib/consent";

async function write(value: "accepte" | "refuse" | null) {
  const jar = await cookies();
  if (value === null) jar.delete(CONSENT_COOKIE);
  else
    jar.set(CONSENT_COOKIE, value, {
      path: "/",
      maxAge: CONSENT_MAX_AGE,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
    });
  revalidatePath("/", "layout");
}

export async function acceptAudience() {
  await write("accepte");
}
export async function refuseAudience() {
  await write("refuse");
}
export async function resetConsent() {
  await write(null);
}
