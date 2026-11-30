"use client";

import { createContext, useContext, useRef } from "react";
import { X } from "lucide-react";
import { buttonClass, type ButtonVariant } from "./button";
import { cn } from "@/lib/cn";

const ModalCtx = createContext<{ close: () => void } | null>(null);
export const useModal = () => useContext(ModalCtx);

export function Modal({
  trigger,
  title,
  description,
  children,
  variant = "primary",
  size = "md",
  wide = false,
  triggerClassName,
}: {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  wide?: boolean;
  triggerClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className={buttonClass(variant, size, triggerClassName)} onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        className={cn(
          "m-auto w-[calc(100%-2rem)] rounded-2xl border border-border bg-surface p-0 text-text shadow-[var(--shadow-pop)] backdrop:bg-black/50 backdrop:backdrop-blur-sm",
          wide ? "max-w-3xl" : "max-w-lg",
        )}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">{title}</h2>
            {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
          </div>
          <button type="button" onClick={close} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Fermer">
            <X className="size-5" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-5 py-5">
          <ModalCtx.Provider value={{ close }}>{children}</ModalCtx.Provider>
        </div>
      </dialog>
    </>
  );
}
