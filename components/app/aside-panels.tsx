"use client";

import {
  IconAdjustmentsHorizontal,
  IconAlertOctagon,
  IconChevronRight,
  IconCircleCheck,
  IconFlask,
  IconSearch,
  IconShieldX,
  IconWorldUpload,
  type Icon as TablerIcon,
} from "@tabler/icons-react";
import { Button, Eyebrow, Panel, Ticker } from "@/components/app/ui";
import { Icon } from "@/components/icon";
import {
  type ClientSnapshot,
  FEATURES,
  type Features,
  type Settings,
} from "@/lib/cep/client";
import { FEATURE_LABELS } from "@/lib/ui/labels";
import { currentScenario } from "@/lib/ui/scenarios";

export function MetricsPanel({ snapshot }: { snapshot: ClientSnapshot }) {
  const { totals, providers, requests } = snapshot;
  const sum = (pick: (c: (typeof providers)[number]["counters"]) => number) =>
    providers.reduce((acc, p) => acc + pick(p.counters), 0);
  const answered = totals.found + totals.notFound;
  const inFlight = requests.filter((r) => r.state === "pending").length;

  const rows = [
    {
      icon: IconSearch,
      label: "Buscas",
      sub: `${inFlight} ${inFlight === 1 ? "chamada" : "chamadas"} em andamento`,
      value: totals.lookups,
    },
    {
      icon: IconCircleCheck,
      label: "Respondidas",
      sub: `${totals.failed} sem resposta`,
      value:
        totals.lookups === 0
          ? "—"
          : `${Math.round((answered / totals.lookups) * 100)}%`,
    },
    {
      icon: IconWorldUpload,
      label: "Chamadas reais",
      sub: "saíram para a API",
      value: sum((c) => c.network),
    },
    {
      icon: IconFlask,
      label: "Simuladas",
      sub: "não tocaram a rede",
      value: sum((c) => c.simulated),
    },
    {
      icon: IconShieldX,
      label: "Evitadas",
      sub: "circuito aberto ou sem cota",
      value: sum((c) => c.blockedByCircuit + c.blockedByQuota),
    },
    {
      icon: IconAlertOctagon,
      label: "429 do servidor",
      sub: "limite simulado estourado",
      value: sum((c) => c.serverRejected),
    },
  ];

  return (
    <Panel label="Métricas" className="flex shrink-0 flex-col gap-3 p-3.5">
      <Eyebrow>Métricas</Eyebrow>
      <div className="flex items-baseline justify-between gap-2 rounded-lg bg-sunken px-3 py-2.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium">Latência média</span>
          <span className="text-micro text-muted">por busca, com failover</span>
        </div>
        <span className="font-mono text-metric font-medium tracking-tight">
          <Ticker
            value={
              totals.avgLookupMs === null
                ? "—"
                : String(Math.round(totals.avgLookupMs))
            }
          />
          <span className="text-body text-muted"> ms</span>
        </span>
      </div>
      <dl className="m-0 flex flex-col">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex h-9 items-center gap-2 border-b border-divider last:border-b-0"
          >
            <span
              aria-hidden="true"
              className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-canvas text-ink-3"
            >
              <Icon as={row.icon} size="sm" />
            </span>
            <dt className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs font-medium">{row.label}</span>
              <span className="truncate text-micro text-muted">{row.sub}</span>
            </dt>
            <dd className="m-0 font-mono text-sm font-medium">
              <Ticker value={row.value} />
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export const SHORT_FEATURE: Record<keyof Features, string> = {
  circuitBreaker: "Circuit breaker",
  localQuota: "Cota local",
  failover: "Failover",
  timeout: "Timeout",
  serverLimit: "Limite do servidor",
};

export function paramsSummary(settings: Settings) {
  return `${settings.failureThreshold} falhas · ${settings.cooldownMs / 1000} s · ${settings.timeoutMs} ms · ${settings.quotaPerMinute}/${settings.serverLimitPerMinute}/min`;
}

export function ResilienceSummary({
  snapshot,
  onConfigure,
}: {
  snapshot: ClientSnapshot;
  onConfigure: () => void;
}) {
  const { features, settings, providers } = snapshot;
  const scenario = currentScenario(
    Object.fromEntries(providers.map((p) => [p.id, p.fault])) as Parameters<
      typeof currentScenario
    >[0],
  );
  return (
    <Panel label="Resiliência" className="flex shrink-0 flex-col gap-2.5 p-3.5">
      <div className="flex items-center justify-between">
        <Eyebrow>Resiliência</Eyebrow>
        <Button size="sm" onClick={onConfigure}>
          <Icon as={IconAdjustmentsHorizontal} size="sm" />
          Configurar
        </Button>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {FEATURES.map((feature) => {
          const on = features[feature];
          return (
            <li
              key={feature}
              title={FEATURE_LABELS[feature][on ? "on" : "off"]}
              className="flex items-center gap-2 text-xs"
            >
              <span
                aria-hidden="true"
                className={`size-2 rounded-full transition-colors duration-300 ${on ? "bg-ok-dot" : "bg-off"}`}
              />
              <span className="flex-1">{SHORT_FEATURE[feature]}</span>
              <span
                key={String(on)}
                className={`animate-fade-in font-medium ${on ? "text-ok" : "text-muted"}`}
              >
                {on ? "Ligado" : "Desligado"}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-0.5 rounded-lg bg-sunken px-2.5 py-2 text-micro">
        <span>
          <span className="text-muted">Cenário: </span>
          <span className="font-medium">
            {scenario?.label ?? "Personalizado"}
          </span>
        </span>
        <span className="font-mono text-muted">{paramsSummary(settings)}</span>
      </div>
    </Panel>
  );
}

export type LearnTopic = { id: string; label: string; icon: TablerIcon };

export function LearnPanel({
  topics,
  onPick,
}: {
  topics: LearnTopic[];
  onPick: (id: string) => void;
}) {
  return (
    <Panel label="Entenda" className="flex shrink-0 flex-col gap-1.5 p-3.5">
      <Eyebrow>Entenda</Eyebrow>
      <ul className="m-0 flex list-none flex-col p-0">
        {topics.map((topic) => (
          <li key={topic.id}>
            <button
              type="button"
              onClick={() => onPick(topic.id)}
              className="flex h-8 w-full items-center gap-2 rounded-md px-1.5 text-left text-body font-medium text-ink transition-colors hover:bg-sunken hover-nudge"
            >
              <span className="text-ink-3">
                <Icon as={topic.icon} size="sm" />
              </span>
              <span className="flex-1">{topic.label}</span>
              <Icon as={IconChevronRight} size="sm" className="text-faint" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
