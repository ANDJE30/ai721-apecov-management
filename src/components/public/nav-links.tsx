"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <ul className="hidden items-center gap-1 lg:flex">
      {links.map((l) => {
        const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
        return (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "block rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                active ? "text-brand-800 dark:text-white" : "text-muted hover:text-text",
              )}
            >
              {l.label}
              <span className={cn("mx-auto mt-0.5 block h-0.5 w-5 rounded-full", active ? "bg-accent-500" : "bg-transparent")} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
