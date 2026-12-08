import type { ReactNode } from "react";
import type { ProviderId } from "@/lib/validation/cep";

export type Tone = "neutral" | "ok" | "warn" | "bad" | "accent";

const TONE: Record<Tone, string> = {
  neutral: "bg-sunken text-muted",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  accent: "bg-accent-soft text-accent",
};

export function Tag({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}

export function Card({
  title,
  action,
  children,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4 shadow-sm sm:p-5">
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-3">
          {title && (
            <h2 className="text-sm font-semibold tracking-wide text-ink uppercase">
              {title}
            </h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

const PROVIDER_DOT: Record<ProviderId, string> = {
  opencep: "bg-opencep",
  viacep: "bg-viacep",
  brasilapi: "bg-brasilapi",
};

export const PROVIDER_TEXT: Record<ProviderId, string> = {
  opencep: "text-opencep",
  viacep: "text-viacep",
  brasilapi: "text-brasilapi",
};

export const PROVIDER_BAR: Record<ProviderId, string> = PROVIDER_DOT;

export function ProviderDot({ id }: { id: ProviderId }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2.5 shrink-0 rounded-full ${PROVIDER_DOT[id]}`}
    />
  );
}
