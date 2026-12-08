"use client";

import { IconX, type Icon as TablerIcon } from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef } from "react";
import { Icon } from "@/components/icon";

const WIDTH = {
  md: "max-w-155",
  lg: "max-w-240",
  xl: "max-w-260",
  "2xl": "max-w-280",
} as const;

type Props = {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  width: keyof typeof WIDTH;
  /** Altura fixa (modais com navegação lateral) ou a do conteúdo. */
  tall?: boolean;
  children: ReactNode;
};

/**
 * Sempre montado: o conteúdo fica no HTML do servidor e a entrada/saída é uma transição.
 * Fechado, fica `inert` (fora do Tab e do leitor de tela). Esc e clique no fundo fecham;
 * o foco entra no diálogo ao abrir e volta para quem o abriu ao fechar.
 */
export function Modal({
  open,
  onClose,
  labelledBy,
  width,
  tall = false,
  children,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      returnTo.current = document.activeElement as HTMLElement | null;
      const target =
        panelRef.current?.querySelector<HTMLElement>("[data-autofocus]") ??
        panelRef.current;
      target?.focus({ preventScroll: true });
    } else if (returnTo.current) {
      returnTo.current.focus({ preventScroll: true });
      returnTo.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: o fundo só fecha no clique; o teclado usa Esc (no document) e o botão Fechar.
    <div
      inert={!open}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-scrim p-3 transition-overlay sm:p-6 ${open ? "visible opacity-100" : "invisible opacity-0"}`}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`flex max-h-full w-full flex-col overflow-hidden rounded-2xl bg-surface shadow-modal outline-none transition-overlay ${WIDTH[width]} ${tall ? "h-full max-h-190" : ""} ${open ? "translate-y-0 scale-100" : "translate-y-3.5 scale-98"}`}
      >
        {children}
      </div>
    </div>
  );
}

export function CloseButton({
  onClose,
  className = "",
}: {
  onClose: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Fechar"
      data-autofocus
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-canvas text-ink transition-colors hover:bg-track ${className}`}
    >
      <Icon as={IconX} />
    </button>
  );
}

/** Navegação lateral de um modal com abas (Sobre, Como funciona). */
export function SideNav<T extends string>({
  items,
  current,
  onPick,
  label,
  tiles = false,
}: {
  items: { id: T; label: string; sub?: string; icon: TablerIcon }[];
  current: T;
  onPick: (id: T) => void;
  label: string;
  tiles?: boolean;
}) {
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((item) => {
        const active = item.id === current;
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onPick(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex w-full items-center rounded-lg text-left transition-all ${tiles ? "min-h-12 gap-2.5 px-2.5 py-1.5" : "h-9 gap-2 px-2.5"} ${active ? "bg-surface shadow-sm" : "hover:bg-track"}`}
            >
              {tiles ? (
                <span
                  className={`flex size-7.5 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${active ? "bg-accent text-on-accent" : "bg-track text-ink-3"}`}
                >
                  <Icon as={item.icon} />
                </span>
              ) : (
                <span className={active ? "text-ink" : "text-muted"}>
                  <Icon as={item.icon} />
                </span>
              )}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  className={`text-body ${tiles ? "font-semibold" : "font-medium"} ${active ? "text-ink" : "text-ink-2"}`}
                >
                  {item.label}
                </span>
                {item.sub && (
                  <span className="text-micro text-muted">{item.sub}</span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
