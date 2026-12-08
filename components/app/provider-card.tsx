"use client";

import {
  IconArrowsMaximize,
  IconPlugConnectedX,
  IconRefresh,
} from "@tabler/icons-react";
import { useId } from "react";
import {
  IconButton,
  Meter,
  Pill,
  PROVIDER_STROKE,
  ProviderDot,
  Ticker,
  type Tone,
} from "@/components/app/ui";
import { Icon } from "@/components/icon";
import type { Features, ProviderState } from "@/lib/cep/client";
import { FAULT_MODES, type FaultMode } from "@/lib/http/fetch-json";
import type { CircuitState } from "@/lib/resilience/circuit-breaker";
import { CIRCUIT_LABELS, FAULT_LABELS } from "@/lib/ui/labels";
import type { ProviderId } from "@/lib/validation/cep";

export const CIRCUIT_VISUAL: Record<
  CircuitState,
  { tone: Tone; dot: string; pulse: string }
> = {
  closed: {
    tone: "ok",
    dot: "bg-ok-dot text-ok-dot",
    pulse: "animate-pulse-ring",
  },
  open: {
    tone: "bad",
    dot: "bg-bad-strong text-bad-strong",
    pulse: "animate-pulse-ring-fast",
  },
  half_open: {
    tone: "warn",
    dot: "bg-warn text-warn",
    pulse: "animate-pulse-ring",
  },
};

export const ms = (value: number | null) =>
  value === null ? "—" : `${Math.round(value)} ms`;

export const secondsUntil = (until: number | null, now: number | null) =>
  until === null || now === null
    ? null
    : Math.max(0, Math.ceil((until - now) / 1000));

/** Estado do circuito como etiqueta com um ponto que pulsa; a troca de estado anima. */
export function CircuitPill({
  state,
  enabled,
}: {
  state: ProviderState;
  enabled: boolean;
}) {
  if (!enabled) {
    return (
      <Pill tone="neutral">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-off" />
        Breaker desligado
      </Pill>
    );
  }
  const visual = CIRCUIT_VISUAL[state.circuit.state];
  return (
    <span key={state.circuit.state} className="inline-flex animate-pop-in">
      <Pill tone={visual.tone}>
        <span
          aria-hidden="true"
          className={`size-1.5 rounded-full ${visual.dot} ${visual.pulse}`}
        />
        Circuito {CIRCUIT_LABELS[state.circuit.state].toLowerCase()}
      </Pill>
    </span>
  );
}

/** Uma frase curta sobre o que vai acontecer a seguir com este provedor. */
export function providerHint(
  state: ProviderState,
  features: Features,
  now: number | null,
): string | null {
  const { circuit, quota } = state;
  if (features.circuitBreaker && circuit.state === "open") {
    const s = secondsUntil(circuit.retryAt, now);
    return s === null ? "Circuito aberto" : `Sonda liberada em ${s} s`;
  }
  if (features.circuitBreaker && circuit.state === "half_open") {
    return circuit.probeInFlight
      ? "Sonda em andamento…"
      : "Próxima chamada será a sonda";
  }
  if (features.localQuota && quota.remaining === 0) {
    const s = secondsUntil(quota.resetAt, now);
    return s === null
      ? "Cota esgotada"
      : `Cota esgotada · libera 1 vaga em ${s} s`;
  }
  return null;
}

export function Sparkline({
  id,
  samples,
  label,
}: {
  id: ProviderId;
  samples: number[];
  label: string;
}) {
  if (samples.length < 2) {
    return (
      <div className="flex h-7 items-center justify-center rounded-md border border-dashed border-line-strong text-micro text-muted">
        latência aparece após 2 respostas
      </div>
    );
  }
  const W = 240;
  const H = 28;
  const max = Math.max(...samples);
  const min = Math.min(...samples);
  const span = Math.max(1, max - min);
  const step = W / (samples.length - 1);
  const points = samples
    .map(
      (v, i) =>
        `${(i * step).toFixed(1)},${(H - 3 - ((v - min) / span) * (H - 6)).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="h-7 w-full"
      role="img"
      aria-label={`${label}: mínima ${Math.round(min)} ms, máxima ${Math.round(max)} ms em ${samples.length} respostas`}
    >
      <polyline
        key={samples.length}
        points={points}
        fill="none"
        strokeWidth="1.75"
        vectorEffect="non-scaling-stroke"
        className={`animate-reveal ${PROVIDER_STROKE[id]}`}
      />
    </svg>
  );
}

export function FaultSelect({
  id,
  state,
  onFault,
  className = "",
}: {
  id?: string;
  state: ProviderState;
  onFault: (fault: FaultMode) => void;
  className?: string;
}) {
  return (
    <select
      id={id}
      value={state.fault}
      onChange={(event) => onFault(event.target.value as FaultMode)}
      aria-label={id ? undefined : `Simular falha no ${state.name}`}
      className={`min-w-0 rounded-lg border bg-surface px-2 text-xs text-ink transition-colors ${state.fault === "none" ? "border-line-strong" : "border-warn-line bg-warn-soft"} ${className}`}
    >
      {FAULT_MODES.map((mode) => (
        <option key={mode} value={mode}>
          {FAULT_LABELS[mode]}
        </option>
      ))}
    </select>
  );
}

type Props = {
  state: ProviderState;
  features: Features;
  now: number | null;
  live: boolean;
  onOpen: () => void;
  onFault: (fault: FaultMode) => void;
  onTrip: () => void;
  onReset: () => void;
};

export function ProviderCard({
  state,
  features,
  now,
  live,
  onOpen,
  onFault,
  onTrip,
  onReset,
}: Props) {
  const titleId = useId();
  const { circuit, quota, serverLimit, latency } = state;
  const hint = providerHint(state, features, now);
  const open = features.circuitBreaker && circuit.state === "open";

  return (
    <section
      aria-labelledby={titleId}
      className={`flex shrink-0 flex-col justify-between gap-2.5 rounded-xl border bg-surface p-3.5 transition-colors duration-300 app:min-h-0 app:flex-1 ${open ? "border-bad-line" : "border-line"}`}
    >
      <div className="flex items-center gap-2">
        <ProviderDot id={state.id} />
        <h2 id={titleId} className="m-0 text-sm font-semibold">
          {state.name}
        </h2>
        {live && (
          <span
            role="img"
            aria-label="chamada em andamento"
            className="size-1.5 animate-live rounded-full bg-accent"
          />
        )}
        <span className="ml-auto">
          <CircuitPill state={state} enabled={features.circuitBreaker} />
        </span>
        <IconButton
          label={`Detalhes do ${state.name}`}
          onClick={onOpen}
          className="size-7 rounded-md"
        >
          <Icon as={IconArrowsMaximize} size="sm" />
        </IconButton>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <MiniMeter
          label="Falhas"
          used={circuit.consecutiveFailures}
          limit={circuit.failureThreshold}
          tone="bad"
          enabled={features.circuitBreaker}
        />
        <MiniMeter
          label="Cota"
          used={quota.used}
          limit={quota.limit}
          tone={quota.remaining === 0 ? "bad" : "accent"}
          enabled={features.localQuota}
        />
        <MiniMeter
          label="Limite"
          used={serverLimit.used}
          limit={serverLimit.limit}
          tone={serverLimit.remaining === 0 ? "bad" : "accent"}
          enabled={features.serverLimit}
        />
      </div>

      <p
        className={`m-0 min-h-4 text-micro ${open ? "text-bad" : "text-muted"}`}
        aria-live="polite"
      >
        {hint}
      </p>

      <dl className="m-0 grid grid-cols-4 gap-1 rounded-lg bg-sunken px-2 py-1.5">
        <Stat label="última" value={ms(latency.last)} />
        <Stat label="EWMA" value={ms(latency.ewma)} />
        <Stat label="p95" value={ms(latency.p95)} />
        <Stat
          label="sucesso"
          value={
            latency.successRate === null
              ? "—"
              : `${Math.round(latency.successRate * 100)}%`
          }
        />
      </dl>

      <Sparkline
        id={state.id}
        samples={latency.samples}
        label={`Latência recente do ${state.name}`}
      />

      <div className="flex items-center gap-1.5">
        <FaultSelect state={state} onFault={onFault} className="h-8.5 flex-1" />
        <IconButton
          label={`Abrir circuito do ${state.name}`}
          onClick={onTrip}
          disabled={!features.circuitBreaker || open}
          className="size-8.5"
        >
          <Icon as={IconPlugConnectedX} size="sm" />
        </IconButton>
        <IconButton
          label={`Reiniciar ${state.name}`}
          onClick={onReset}
          className="size-8.5 hover-spin"
        >
          <Icon as={IconRefresh} size="sm" />
        </IconButton>
      </div>
    </section>
  );
}

function MiniMeter({
  label,
  used,
  limit,
  tone,
  enabled,
}: {
  label: string;
  used: number;
  limit: number;
  tone: "accent" | "bad";
  enabled: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-1 transition-opacity ${enabled ? "" : "opacity-40"}`}
    >
      <div className="flex justify-between text-micro text-muted">
        <span>{label}</span>
        <span className="font-mono text-ink">
          {enabled ? (
            <>
              <Ticker value={used} />/{limit}
            </>
          ) : (
            "off"
          )}
        </span>
      </div>
      <Meter
        pct={enabled ? (used / Math.max(1, limit)) * 100 : 0}
        tone={tone}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse gap-0.5">
      <dt className="text-nano text-muted">{label}</dt>
      <dd className="m-0 font-mono text-xs font-medium">
        <Ticker value={value} />
      </dd>
    </div>
  );
}
