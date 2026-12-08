"use client";

import {
  IconCircleCheck,
  IconCircleHalf2,
  IconCircleX,
  IconExternalLink,
  IconFlask,
  IconPlugConnectedX,
  IconRefresh,
} from "@tabler/icons-react";
import { useId } from "react";
import { Icon } from "@/components/icon";
import { Sparkline } from "@/components/simulator/sparkline";
import { ProviderDot, Tag, type Tone } from "@/components/ui";
import type { ProviderState } from "@/lib/cep/client";
import { PROVIDER_BY_ID } from "@/lib/cep/providers";
import { FAULT_MODES, type FaultMode } from "@/lib/http/fetch-json";
import type { CircuitState } from "@/lib/resilience/circuit-breaker";
import { CIRCUIT_LABELS, FAULT_LABELS } from "@/lib/ui/labels";

const CIRCUIT_TONE: Record<
  CircuitState,
  { tone: Tone; icon: typeof IconCircleCheck }
> = {
  closed: { tone: "ok", icon: IconCircleCheck },
  open: { tone: "bad", icon: IconCircleX },
  half_open: { tone: "warn", icon: IconCircleHalf2 },
};

type Props = {
  state: ProviderState;
  now: number | null;
  onFault: (fault: FaultMode) => void;
  onTrip: () => void;
  onReset: () => void;
};

const ms = (value: number | null) =>
  value === null ? "—" : `${Math.round(value)} ms`;
const seconds = (until: number | null, now: number | null) =>
  until === null || now === null
    ? null
    : Math.max(0, Math.ceil((until - now) / 1000));

export function ProviderCard({ state, now, onFault, onTrip, onReset }: Props) {
  const provider = PROVIDER_BY_ID[state.id];
  const selectId = useId();
  const { circuit, quota, latency } = state;
  const visual = CIRCUIT_TONE[circuit.state];
  const reopenIn = seconds(circuit.retryAt, now);
  const quotaIn = seconds(quota.resetAt, now);
  const quotaPct = (quota.used / Math.max(1, quota.limit)) * 100;
  const failPct =
    (circuit.consecutiveFailures / Math.max(1, circuit.failureThreshold)) * 100;

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-sm">
      <header className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="flex items-center gap-2 font-semibold">
            <ProviderDot id={state.id} />
            {provider.name}
          </h3>
          <a
            href={provider.docsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-accent"
          >
            documentação
            <Icon as={IconExternalLink} className="size-3" />
          </a>
        </div>
        <Tag tone={visual.tone}>
          <Icon as={visual.icon} className="size-3.5" />
          {CIRCUIT_LABELS[circuit.state]}
        </Tag>
      </header>

      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-xs text-muted">
          <span>Falhas seguidas</span>
          <span className="font-mono">
            {circuit.consecutiveFailures}/{circuit.failureThreshold}
          </span>
        </div>
        <Meter
          pct={failPct}
          tone={circuit.state === "closed" ? "warn" : "bad"}
        />
        <p className="min-h-4 text-xs text-muted" aria-live="polite">
          {circuit.state === "open" &&
            reopenIn !== null &&
            `Sonda liberada em ${reopenIn} s`}
          {circuit.state === "half_open" &&
            (circuit.probeInFlight
              ? "Sonda em andamento…"
              : "Próxima chamada será a sonda")}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-xs text-muted">
          <span>Cota local (por minuto)</span>
          <span className="font-mono">
            {quota.used}/{quota.limit}
          </span>
        </div>
        <Meter pct={quotaPct} tone={quota.remaining === 0 ? "bad" : "accent"} />
        <p className="min-h-4 text-xs text-muted">
          {quota.remaining === 0 &&
            quotaIn !== null &&
            `Libera 1 vaga em ${quotaIn} s`}
        </p>
      </div>

      <dl className="grid grid-cols-4 gap-2 rounded-lg bg-sunken p-2.5 text-center">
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
      <Sparkline id={state.id} samples={latency.samples} />

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={selectId}
          className="flex items-center gap-1.5 text-xs font-medium text-muted"
        >
          <Icon as={IconFlask} className="size-3.5" />
          Simular falha
        </label>
        <select
          id={selectId}
          value={state.fault}
          onChange={(event) => onFault(event.target.value as FaultMode)}
          className={`h-9 rounded-lg border px-2 text-sm ${state.fault === "none" ? "border-line bg-surface" : "border-warn bg-warn-soft"}`}
        >
          {FAULT_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {FAULT_LABELS[mode]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onTrip}
          disabled={circuit.state === "open"}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line px-2 py-1.5 text-sm hover:bg-sunken disabled:opacity-40"
        >
          <Icon as={IconPlugConnectedX} />
          Abrir circuito
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line px-2 py-1.5 text-sm hover:bg-sunken"
        >
          <Icon as={IconRefresh} />
          Reiniciar
        </button>
      </div>
    </article>
  );
}

const METER_TONE: Record<"warn" | "bad" | "accent", string> = {
  warn: "bg-warn",
  bad: "bg-bad",
  accent: "bg-accent",
};

function Meter({ pct, tone }: { pct: number; tone: keyof typeof METER_TONE }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
      <div
        className={`h-full rounded-full transition-all ${METER_TONE[tone]}`}
        style={{ width: `${Math.min(100, pct)}%` }}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-faint">{label}</dt>
      <dd className="font-mono text-sm">{value}</dd>
    </div>
  );
}
