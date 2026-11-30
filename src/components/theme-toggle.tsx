import { Moon, Sun } from "lucide-react";
import { cookies } from "next/headers";
import { toggleTheme } from "@/app/actions/theme";

export async function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = (await cookies()).get("apecov_theme")?.value === "dark";
  return (
    <form action={toggleTheme} className={className}>
      <button
        type="submit"
        className="inline-flex size-10 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-text"
        aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}
        title={dark ? "Mode clair" : "Mode sombre"}
      >
        {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </button>
    </form>
  );
}
