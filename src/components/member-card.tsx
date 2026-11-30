import Image from "next/image";
import QRCode from "qrcode";
import { CATEGORY_LABELS } from "@/lib/format";

export async function MemberCard({
  member,
  appUrl,
  fiscalYear,
  inGoodStanding,
}: {
  member: { firstName: string; lastName: string; matricule: string; category: string; cardToken: string; collegeFunction: string | null };
  appUrl: string;
  fiscalYear: string;
  inGoodStanding: boolean;
}) {
  const url = `${appUrl.replace(/\/$/, "")}/verifier/${member.cardToken}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#121c4a", light: "#ffffff" } });
  return (
    <div className="mx-auto w-full max-w-[430px]">
      <div className="relative aspect-[85.6/54] overflow-hidden rounded-2xl bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 p-5 text-white shadow-[var(--shadow-pop)] print:shadow-none">
        <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-accent-500/30 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 size-48 rounded-full bg-teal-500/25 blur-2xl" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <Image src="/brand/logo.png" alt="" width={36} height={36} />
            <div className="leading-tight">
              <p className="font-display text-sm font-extrabold">APECOV</p>
              <p className="text-[9px] text-brand-200">Association du Personnel du Collège Vogt</p>
            </div>
            <p className="ml-auto rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-semibold">{fiscalYear}</p>
          </div>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] tracking-wider text-brand-200 uppercase">Carte de membre</p>
              <p className="truncate font-display text-lg leading-tight font-extrabold">{member.firstName}</p>
              <p className="truncate font-display text-lg leading-tight font-extrabold">{member.lastName}</p>
              <p className="mt-1 text-[11px] text-brand-100">
                {member.matricule} · {CATEGORY_LABELS[member.category]}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-brand-200">{member.collegeFunction}</p>
              <p className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold ${inGoodStanding ? "bg-emerald-400/90 text-emerald-950" : "bg-amber-300 text-amber-950"}`}>
                {inGoodStanding ? "EN RÈGLE" : "À RÉGULARISER"}
              </p>
            </div>
            <div className="shrink-0 rounded-lg bg-white p-1.5">
              <div className="size-[84px] [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Scannez le QR code pour vérifier l&apos;authenticité de la carte. « Ora et Labora »</p>
    </div>
  );
}

export function fiscalYearLabel(startMonth: number, d = new Date()): string {
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  return m >= startMonth ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}
