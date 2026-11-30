"use client";

import { Printer } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

export function PrintButton({ label = "Imprimer" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("outline", "md", "no-print")}>
      <Printer className="size-4" /> {label}
    </button>
  );
}
