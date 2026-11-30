"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";

export function UserMenu({ name, roleLabel, initials, hasMember }: { name: string; roleLabel: string; initials: string; hasMember: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl py-1 pr-2 pl-1 hover:bg-surface-2" aria-expanded={open} aria-haspopup="menu">
        <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-700 to-teal-500 text-sm font-bold text-white">{initials}</span>
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-[11rem] truncate text-sm font-semibold">{name}</span>
          <span className="block max-w-[11rem] truncate text-xs text-muted">{roleLabel}</span>
        </span>
        <ChevronDown className="hidden size-4 text-muted md:block" />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-surface py-1.5 shadow-[var(--shadow-pop)]">
          <div className="border-b border-border px-4 py-2.5 md:hidden">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="truncate text-xs text-muted">{roleLabel}</p>
          </div>
          {hasMember ? (
            <Link href="/espace/profil" role="menuitem" className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-surface-2" onClick={() => setOpen(false)}>
              <UserRound className="size-4 text-muted" /> Mon espace membre
            </Link>
          ) : null}
          <Link href="/espace/securite" role="menuitem" className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-surface-2" onClick={() => setOpen(false)}>
            <ShieldCheck className="size-4 text-muted" /> Sécurité du compte
          </Link>
          <form action={logoutAction}>
            <button type="submit" role="menuitem" className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
              <LogOut className="size-4" /> Se déconnecter
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
