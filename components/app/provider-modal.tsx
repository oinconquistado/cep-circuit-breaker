"use client";

import {
  IconExternalLink,
  IconPlugConnectedX,
  IconRefresh,
} from "@tabler/icons-react";
import { useId } from "react";
import { CloseButton, Modal } from "@/components/app/modal";
import {
  CircuitPill,
  FaultSelect,
  ms,
  providerHint,
  Sparkline,
} from "@/components/app/provider-card";
import { Button, Meter, ProviderDot, Ticker } from "@/components/app/ui";
import { Icon } from "@/components/icon";
import type { Features, ProviderState } from "@/lib/cep/client";
import { PROVIDER_BY_ID } from "@/lib/cep/providers";
import type { FaultMode } from "@/lib/http/fetch-json";
import type { RateLimiterSnapshot } from "@/lib/resilience/rate-limiter";

type Props = {
  open: boolean;
  onClose: () => void;
  state: ProviderState;
  features: Features;
  now: number | null;
  onFault: (fault: FaultMode) => void;
  onTrip: () => void;
  onReset: () => void;
  onExhaustQuota: () => void;
  onExhaustServer: () => void;
};

export function ProviderModal({
  open,
  onClose,
  state,
  features,
  now,
  onFault,
  onTrip,
  onReset,
  onExhaustQuota,
  onExhaustServer,
}: Props) {
  const titleId = useId();
  const selectId = useId();
  const provider = PROVIDER_BY_ID[state.id];
  const { counters, latency } = state;
  const hint = providerHint(state, features, now);

  const counterCells: [string, number][] = [
    ["reais", counters.network],
    ["simuladas", counters.simulated],
    ["OK", counters.ok],
    ["falhas", counters.failed],
    ["não achou", counters.notFound],
    ["bloq. circuito", counters.blockedByCircuit],
    ["bloq. cota", counters.blockedByQuota],
    ["429 servidor", counters.serverRejected],
  ];

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} width="md">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-track px-6 py-4">
        <ProviderDot id={state.id} />
        <h2 id={titleId} className="m-0 text-lg font-semibold">
          {state.name}
        </h2>
        <CircuitPill state={state} enabled={features.circuitBreaker} />
        <a
          href={provider.docsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-link hover:text-link-hover hover:underline"
        >
          documentação
          <Icon as={IconExternalLink} size="sm" />
        </a>
        <CloseButton onClose={onClose} className="ml-auto" />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-6 py-4.5">
        {hint && (
          <p className="m-0 animate-fade-in rounded-lg bg-warn-soft px-3 py-2 text-xs text-warn">
            {hint}
          </p>
        )}
        <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {counterCells.map(([label, value]) => (
            <div
              key={label}
              className="flex flex-col-reverse gap-0.5 rounded-lg bg-sunken px-3 py-2.5"
            >
              <dt className="text-micro text-muted">{label}</dt>
              <dd className="m-0 font-mono text-xl font-medium">
                <Ticker value={value} />
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-xs">
            <span className="font-semibold">Latência</span>
            <span className="font-mono text-muted">
              EWMA {ms(latency.ewma)} · p50 {ms(latency.p50)} · p95{" "}
              {ms(latency.p95)}
            </span>
          </div>
          <Sparkline
            id={state.id}
            samples={latency.samples}
            label={`Latência recente do ${state.name}`}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <LimitBox
            title="Cota local (nossa)"
            snapshot={state.quota}
            enabled={features.localQuota}
            action="Esgotar cota"
            onAction={onExhaustQuota}
          />
          <LimitBox
            title="Limite do servidor (simulado)"
            snapshot={state.serverLimit}
            enabled={features.serverLimit}
            action="Esgotar limite"
            onAction={onExhaustServer}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={selectId} className="text-body font-semibold">
            Simular falha
          </label>
          <FaultSelect
            id={selectId}
            state={state}
            onFault={onFault}
            className="h-10 text-body"
          />
          <span className="text-xs text-muted">
            Falhas simuladas nunca tocam a rede.
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-track bg-footer px-6 py-3.5">
        <Button
          onClick={onTrip}
          disabled={!features.circuitBreaker || state.circuit.state === "open"}
        >
          <Icon as={IconPlugConnectedX} size="sm" />
          Abrir circuito
        </Button>
        <Button onClick={onReset} className="hover-spin">
          <Icon as={IconRefresh} size="sm" />
          Reiniciar
        </Button>
        <Button variant="primary" onClick={onClose} className="ml-auto px-4.5">
          Fechar
        </Button>
      </div>
    </Modal>
  );
}

function LimitBox({
  title,
  snapshot,
  enabled,
  action,
  onAction,
}: {
  title: string;
  snapshot: RateLimiterSnapshot;
  enabled: boolean;
  action: string;
  onAction: () => void;
}) {
  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border border-line p-3 transition-opacity ${enabled ? "" : "opacity-50"}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-body font-semibold">{title}</span>
        <span className="font-mono text-xs whitespace-nowrap">
          <Ticker value={snapshot.used} />/{snapshot.limit} por min
        </span>
      </div>
      <Meter
        pct={(snapshot.used / Math.max(1, snapshot.limit)) * 100}
        tone={snapshot.remaining === 0 ? "bad" : "accent"}
        thick
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">
          {enabled ? `${snapshot.remaining} restantes` : "recurso desligado"}
        </span>
        <Button
          size="sm"
          onClick={onAction}
          disabled={!enabled || snapshot.remaining === 0}
        >
          {action}
        </Button>
      </div>
    </div>
  );
}
