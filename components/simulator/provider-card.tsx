"use client";

import {
  IconCircleCheck,
  IconCircleHalf2,
  IconCircleOff,
  IconCircleX,
  IconExternalLink,
  IconFlask,
  IconPlugConnectedX,
  IconRefresh,
} from "@tabler/icons-react";
import { useId } from "react";
import { Icon } from "@/components/icon";
import { Sparkline } from "@/components/simulator/sparkline";
import { Meter, ProviderDot, Tag, type Tone } from "@/components/ui";
import type { Features, ProviderState } from "@/lib/cep/client";
import { PROVIDER_BY_ID } from "@/lib/cep/providers";
import { FAULT_MODES, type FaultMode } from "@/lib/http/fetch-json";
import type { CircuitState } from "@/lib/resilience/circuit-breaker";
import type { RateLimiterSnapshot } from "@/lib/resilience/rate-limiter";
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
  features: Features;
  now: number | null;
  onFault: (fault: FaultMode) => void;
  onTrip: () => void;
  onReset: () => void;
  onExhaustQuota: () => void;
  onExhaustServer: () => void;
};

const ms = (value: number | null) =>
  value === null ? "—" : `${Math.round(value)} ms`;
const seconds = (until: number | null, now: number | null) =>
  until === null || now === null
    ? null
    : Math.max(0, Math.ceil((until - now) / 1000));

export function ProviderCard({
  state,
  features,
  now,
  onFault,
  onTrip,
  onReset,
  onExhaustQuota,
  onExhaustServer,
}: Props) {
  const provider = PROVIDER_BY_ID[state.id];
  const selectId = useId();
  const { circuit, quota, serverLimit, latency, counters } = state;
  const breakerOn = features.circuitBreaker;
  const visual = CIRCUIT_TONE[circuit.state];
  const reopenIn = seconds(circuit.retryAt, now);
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
        {breakerOn ? (
          <Tag tone={visual.tone}>
            <Icon as={visual.icon} className="size-3.5" />
            Circuito {CIRCUIT_LABELS[circuit.state].toLowerCase()}
          </Tag>
        ) : (
          <Tag>
            <Icon as={IconCircleOff} className="size-3.5" />
            Breaker desligado
          </Tag>
        )}
      </header>

      <div className={`flex flex-col gap-1.5 ${breakerOn ? "" : "opacity-40"}`}>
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
          {breakerOn &&
            circuit.state === "open" &&
            reopenIn !== null &&
            `Sonda liberada em ${reopenIn} s`}
          {breakerOn &&
            circuit.state === "half_open" &&
            (circuit.probeInFlight
              ? "Sonda em andamento…"
              : "Próxima chamada será a sonda")}
        </p>
      </div>

      <LimitMeter
        label="Cota local (nossa)"
        limit={quota}
        enabled={features.localQuota}
        now={now}
        actionLabel="Esgotar cota"
        onAction={onExhaustQuota}
      />
      <LimitMeter
        label="Limite do servidor (simulado)"
        limit={serverLimit}
        enabled={features.serverLimit}
        now={now}
        actionLabel="Esgotar limite"
        onAction={onExhaustServer}
      />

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

      <dl className="grid grid-cols-4 gap-x-2 gap-y-2 text-center">
        <Counter label="reais" value={counters.network} />
        <Counter label="simuladas" value={counters.simulated} />
        <Counter label="OK" value={counters.ok} tone="text-ok" />
        <Counter label="falhas" value={counters.failed} tone="text-bad" />
        <Counter label="não achou" value={counters.notFound} />
        <Counter
          label="bloq. circuito"
          value={counters.blockedByCircuit}
          tone="text-warn"
        />
        <Counter
          label="bloq. cota"
          value={counters.blockedByQuota}
          tone="text-warn"
        />
        <Counter
          label="429 servidor"
          value={counters.serverRejected}
          tone="text-bad"
        />
      </dl>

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
          disabled={!breakerOn || circuit.state === "open"}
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

function LimitMeter({
  label,
  limit,
  enabled,
  now,
  actionLabel,
  onAction,
}: {
  label: string;
  limit: RateLimiterSnapshot;
  enabled: boolean;
  now: number | null;
  actionLabel: string;
  onAction: () => void;
}) {
  const pct = (limit.used / Math.max(1, limit.limit)) * 100;
  const freeIn = seconds(limit.resetAt, now);
  return (
    <div className={`flex flex-col gap-1.5 ${enabled ? "" : "opacity-40"}`}>
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>{label}</span>
        <span className="flex items-center gap-2">
          <span className="font-mono" aria-live="polite">
            {limit.used}/{limit.limit} por min
          </span>
          <button
            type="button"
            onClick={onAction}
            disabled={!enabled || limit.remaining === 0}
            className="rounded-md border border-line px-1.5 py-0.5 hover:border-bad hover:bg-bad-soft hover:text-bad disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-transparent disabled:hover:text-muted"
          >
            {actionLabel}
          </button>
        </span>
      </div>
      <Meter pct={pct} tone={limit.remaining === 0 ? "bad" : "accent"} />
      <p className="min-h-4 text-xs text-muted">
        {!enabled
          ? "Desligado"
          : limit.remaining === 0
            ? freeIn !== null && `Esgotado. Libera 1 vaga em ${freeIn} s`
            : `${limit.remaining} restantes`}
      </p>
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

function Counter({
  label,
  value,
  tone = "",
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs leading-tight text-faint">{label}</dt>
      <dd
        className={`font-mono text-base font-semibold ${value > 0 ? tone : "text-faint"}`}
      >
        {value}
      </dd>
    </div>
  );
}
