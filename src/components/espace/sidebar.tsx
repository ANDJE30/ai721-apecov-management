"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity, Banknote, Bell, CalendarDays, ChartColumn, FolderOpen, Gavel, HandCoins, HeartHandshake, House, KeyRound, Landmark,
  Megaphone, Menu, Package, ScrollText, Settings, ShieldCheck, UserRound, Users, Vote, Wallet, X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { NavSection } from "./nav-config";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  home: House, user: UserRound, bell: Bell, users: Users, landmark: Landmark, calendar: CalendarDays, vote: Vote,
  wallet: Wallet, banknote: Banknote, "hand-coins": HandCoins, heart: HeartHandshake, gavel: Gavel, folder: FolderOpen,
  activity: Activity, package: Package, chart: ChartColumn, megaphone: Megaphone, scroll: ScrollText, key: KeyRound, settings: Settings, shield: ShieldCheck,
};

function NavList({ sections, badges, onNavigate }: { sections: NavSection[]; badges: Record<string, number>; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu de l'espace" className="space-y-6">
      {sections.map((s) => (
        <div key={s.title}>
          <p className="px-3 text-[11px] font-bold tracking-wider text-brand-300/80 uppercase">{s.title}</p>
          <ul className="mt-2 space-y-0.5">
            {s.items.map((it) => {
              const Icon = ICONS[it.icon] ?? House;
              const active = it.href === "/espace" ? pathname === "/espace" : pathname.startsWith(it.href);
              const badge = badges[it.href];
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-white/12 text-white" : "text-brand-100/85 hover:bg-white/6 hover:text-white",
                    )}
                  >
                    <Icon className={cn("size-[18px] shrink-0", active ? "text-accent-300" : "text-brand-300 group-hover:text-brand-100")} />
                    <span className="flex-1 truncate">{it.label}</span>
                    {badge ? (
                      <span className="rounded-full bg-accent-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">{badge > 99 ? "99+" : badge}</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/espace" className="flex items-center gap-3 px-3">
      <Image src="/brand/logo.png" alt="" width={38} height={38} />
      <span className="leading-tight">
        <span className="block font-display text-base font-extrabold text-white">APECOV</span>
        <span className="block text-[11px] text-brand-300">Espace de gestion</span>
      </span>
    </Link>
  );
}

export function Sidebar({ sections, badges }: { sections: NavSection[]; badges: Record<string, number> }) {
  return (
    <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-brand-950 lg:flex">
      <div className="flex h-16 items-center border-b border-white/8">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-5">
        <NavList sections={sections} badges={badges} />
      </div>
      <div className="border-t border-white/8 px-6 py-3 text-[11px] leading-relaxed text-brand-300">
        <p>« Ora et Labora »</p>
        <p>
          Une application <span className="font-semibold text-brand-100">AI721</span> · <span className="italic">« Per ardua, ad astra »</span>
        </p>
      </div>
    </aside>
  );
}

export function MobileSidebar({ sections, badges }: { sections: NavSection[]; badges: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [last, setLast] = useState(pathname);
  if (last !== pathname) {
    setLast(pathname);
    setOpen(false);
  }
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(true)} className="inline-flex size-10 items-center justify-center rounded-xl hover:bg-surface-2" aria-label="Ouvrir le menu" aria-expanded={open}>
        <Menu className="size-6" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden />
          <div role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-brand-950 shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/8 pr-3">
              <Brand />
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-brand-200 hover:bg-white/10" aria-label="Fermer le menu">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-5">
              <NavList sections={sections} badges={badges} onNavigate={() => setOpen(false)} />
            </div>
            <p className="border-t border-white/8 px-6 py-3 text-[11px] text-brand-300">
              Une application <span className="font-semibold text-brand-100">AI721</span> · <span className="italic">« Per ardua, ad astra »</span>
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
