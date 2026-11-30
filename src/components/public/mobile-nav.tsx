"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/cn";

export function MobileNav({ links }: { links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // Ferme le menu après chaque navigation
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex size-10 items-center justify-center rounded-xl text-text hover:bg-surface-2"
        aria-expanded={open}
        aria-controls="menu-mobile"
        aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
      >
        {open ? <X className="size-6" /> : <Menu className="size-6" />}
      </button>
      {open ? (
        <nav id="menu-mobile" className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto border-t border-border bg-surface px-4 py-4">
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={cn(
                    "block rounded-xl px-4 py-3 text-base font-semibold",
                    pathname === l.href ? "bg-brand-50 text-brand-800 dark:bg-brand-900/60 dark:text-white" : "text-text hover:bg-surface-2",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/connexion" className="mt-4 block rounded-xl bg-brand-800 px-4 py-3 text-center font-semibold text-white">
            Espace membre
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
