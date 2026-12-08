import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { ProviderId } from "@/lib/validation/cep";

export type Tone = "neutral" | "ok" | "warn" | "bad" | "accent";

const CHIP: Record<Tone, string> = {
  neutral: "bg-chip text-ink-3",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  accent: "bg-accent-soft text-accent-ink",
};

/** Etiqueta de status: rótulo curto com cor de fundo. */
export function Chip({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-micro font-medium whitespace-nowrap ${CHIP[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

const PILL: Record<Tone, string> = {
  neutral: "bg-chip text-ink-3 border-line-strong",
  ok: "bg-ok-soft text-ok border-ok-line",
  warn: "bg-warn-soft text-warn border-warn-line",
  bad: "bg-bad-soft text-bad border-bad-line",
  accent: "bg-accent-soft text-accent-ink border-accent-line",
};

/** Etiqueta arredondada com borda, usada no estado do circuito. */
export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-micro font-semibold whitespace-nowrap transition-colors ${PILL[tone]}`}
    >
      {children}
    </span>
  );
}

export const PROVIDER_BG: Record<ProviderId, string> = {
  opencep: "bg-opencep",
  viacep: "bg-viacep",
  brasilapi: "bg-brasilapi",
};

export const PROVIDER_TEXT: Record<ProviderId, string> = {
  opencep: "text-opencep",
  viacep: "text-viacep",
  brasilapi: "text-brasilapi",
};

export const PROVIDER_STROKE: Record<ProviderId, string> = {
  opencep: "stroke-opencep",
  viacep: "stroke-viacep",
  brasilapi: "stroke-brasilapi",
};

export function ProviderDot({
  id,
  size = "md",
}: {
  id: ProviderId;
  size?: "sm" | "md";
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-full ${size === "sm" ? "size-2" : "size-2.5"} ${PROVIDER_BG[id]}`}
    />
  );
}

const METER: Record<"accent" | "bad" | "warn", string> = {
  accent: "bg-accent",
  bad: "bg-bad-strong",
  warn: "bg-warn",
};

export function Meter({
  pct,
  tone = "accent",
  thick = false,
}: {
  pct: number;
  tone?: keyof typeof METER;
  thick?: boolean;
}) {
  return (
    <div
      className={`overflow-hidden rounded-full bg-track ${thick ? "h-1.5" : "h-1"}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ease-snappy ${METER[tone]}`}
        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      />
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  describedBy,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-5.5 w-9.5 shrink-0 items-center rounded-full bg-off transition-colors duration-200 aria-checked:bg-ok-strong"
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 size-4.5 rounded-full bg-surface shadow-knob transition-transform duration-200 ease-snappy ${checked ? "translate-x-4.5" : "translate-x-0.5"}`}
      />
    </button>
  );
}

/** Número que "sobe" quando muda: a chave força a animação a rodar de novo. */
export function Ticker({
  value,
  className = "",
}: {
  value: string | number;
  className?: string;
}) {
  return (
    <span className={`inline-block overflow-hidden align-bottom ${className}`}>
      <span key={String(value)} className="inline-block animate-tick">
        {value}
      </span>
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
};

const BUTTON_VARIANT = {
  primary:
    "border-transparent bg-accent text-surface font-semibold hover:bg-accent-strong",
  secondary:
    "border-line-strong bg-surface text-ink font-medium hover:bg-sunken",
  ghost: "border-transparent bg-canvas text-ink hover:bg-track",
};

const BUTTON_SIZE = {
  sm: "h-7 px-2.5 text-xs rounded-md gap-1.5",
  md: "h-9 px-3 text-body rounded-lg gap-1.5",
  lg: "h-11 px-4 text-sm rounded-lg gap-2",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center border whitespace-nowrap transition-colors active:scale-97 disabled:opacity-40 ${BUTTON_VARIANT[variant]} ${BUTTON_SIZE[size]} ${className}`}
      {...rest}
    />
  );
}

/** Botão só com ícone: o nome vem de aria-label. */
export function IconButton({
  label,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink-3 transition-colors hover:bg-sunken active:scale-95 disabled:opacity-40 ${className}`}
      {...rest}
    />
  );
}

export function Panel({
  label,
  className = "",
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={`rounded-xl border border-line bg-surface ${className}`}
    >
      {children}
    </section>
  );
}

export function Eyebrow({
  as: Tag = "h2",
  children,
}: {
  as?: "h2" | "h3" | "p";
  children: ReactNode;
}) {
  return (
    <Tag className="m-0 text-xs font-semibold tracking-wider text-ink-3 uppercase">
      {children}
    </Tag>
  );
}
