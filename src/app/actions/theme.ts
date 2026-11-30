"use server";

import { cookies } from "next/headers";

export async function toggleTheme() {
  const jar = await cookies();
  const next = jar.get("apecov_theme")?.value === "dark" ? "light" : "dark";
  jar.set("apecov_theme", next, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
}
