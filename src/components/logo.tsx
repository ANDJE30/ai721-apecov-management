import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ size = 40, withText = true, className, href = "/" }: { size?: number; withText?: boolean; className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-3", className)} aria-label={withText ? undefined : "APECOV, accueil"}>
      <Image src="/brand/logo.png" alt="" width={size} height={size} sizes={`${size}px`} priority className="shrink-0" />
      {withText ? (
        <span className="leading-tight">
          <span className="block font-display text-[17px] font-extrabold tracking-tight text-brand-800 dark:text-white">APECOV</span>
          <span className="block text-[11px] font-medium text-muted">Personnel du Collège Vogt</span>
        </span>
      ) : null}
    </Link>
  );
}
