"use client";

import {
  IconAlertTriangle,
  IconChevronRight,
  IconCircleCheck,
  IconCircleX,
  IconInfoCircle,
  IconLoader2,
  IconPlayerPause,
  IconPlayerPlay,
  IconSparkles,
  IconTrash,
} from "@tabler/icons-react";
import { type ReactNode, useState } from "react";
import { Icon } from "@/components/icon";
import { PROVIDER_TEXT, ProviderDot, Tag, type Tone } from "@/components/ui";
import type {
  AttemptOutcome,
  LogEvent,
  LogLevel,
  RequestEntry,
} from "@/lib/cep/client";
import { PROVIDER_BY_ID, PROVIDERS } from "@/lib/cep/providers";
import { OUTCOME_LABELS } from "@/lib/ui/labels";
import type { ProviderId } from "@/lib/validation/cep";

const time = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  fractionalSecondDigits: 1,
});

const OUTCOME_TONE: Record<AttemptOutcome, Tone> = {
  found: "ok",
  not_found: "neutral",
  timeout: "bad",
  unreachable: "bad",
  http_error: "bad",
  rate_limited: "bad",
  malformed_response: "bad",
  circuit_open: "warn",
  quota_exhausted: "warn",
  aborted: "neutral",
};

const LEVEL: Record<
  LogLevel,
  { icon: typeof IconInfoCircle; className: string; label: string }
> = {
  info: { icon: IconInfoCircle, className: "text-faint", label: "info" },
  success: { icon: IconCircleCheck, className: "text-ok", label: "sucesso" },
  warn: { icon: IconAlertTriangle, className: "text-warn", label: "aviso" },
  error: { icon: IconCircleX, className: "text-bad", label: "erro" },
};

type Tab = "requests" | "decisions";
type Filter = ProviderId | "all";

type Props = {
  requests: RequestEntry[];
  events: LogEvent[];
  now: number | null;
  onClear: () => void;
};

/**
 * Console ao vivo. "Pausar" congela a lista na tela (a simulação continua rodando),
 * para dar tempo de ler sem as linhas novas empurrarem as antigas.
 */
export function LiveConsole({ requests, events, now, onClear }: Props) {
  const [tab, setTab] = useState<Tab>("requests");
  const [filter, setFilter] = useState<Filter>("all");
  const [frozen, setFrozen] = useState<{
    requests: RequestEntry[];
    events: LogEvent[];
  } | null>(null);

  const shownRequests = (frozen?.requests ?? requests).filter(
    (r) => filter === "all" || r.provider === filter,
  );
  const shownEvents = (frozen?.events ?? events).filter(
    (e) => filter === "all" || e.provider === filter || e.provider === null,
  );
  const pending = requests.filter((r) => r.state === "pending").length;

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div
          role="tablist"
          aria-label="Console"
          className="flex gap-1 rounded-lg bg-sunken p-1"
        >
          <TabButton
            active={tab === "requests"}
            onClick={() => setTab("requests")}
          >
            Requisições ({requests.length})
            {pending > 0 && <Tag tone="accent">{pending} pendente(s)</Tag>}
          </TabButton>
          <TabButton
            active={tab === "decisions"}
            onClick={() => setTab("decisions")}
          >
            Decisões ({events.length})
          </TabButton>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <fieldset className="flex gap-1">
            <legend className="sr-only">Filtrar por provedor</legend>
            <FilterChip
              active={filter === "all"}
              onClick={() => setFilter("all")}
            >
              Todos
            </FilterChip>
            {PROVIDERS.map((p) => (
              <FilterChip
                key={p.id}
                active={filter === p.id}
                onClick={() => setFilter(p.id)}
              >
                <ProviderDot id={p.id} />
                {p.name}
              </FilterChip>
            ))}
          </fieldset>
          <button
            type="button"
            onClick={() => setFrozen(frozen ? null : { requests, events })}
            aria-pressed={frozen !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-sm hover:bg-sunken aria-pressed:border-warn aria-pressed:bg-warn-soft"
          >
            <Icon as={frozen ? IconPlayerPlay : IconPlayerPause} />
            {frozen ? "Retomar" : "Pausar"}
          </button>
          <button
            type="button"
            onClick={() => {
              setFrozen(null);
              onClear();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-sm hover:bg-sunken"
          >
            <Icon as={IconTrash} />
            Limpar log
          </button>
        </div>
      </header>

      {frozen && (
        <p className="border-b border-line bg-warn-soft px-4 py-1.5 text-xs text-warn">
          Visualização pausada. A simulação continua; clique em Retomar para ver
          as linhas novas.
        </p>
      )}

      <div className="max-h-128 overflow-y-auto">
        {tab === "requests" ? (
          shownRequests.length === 0 ? (
            <Empty text="Cada chamada aparece aqui assim que sai: pendente, depois com status, latência e o corpo da resposta." />
          ) : (
            <ol aria-live="polite">
              {shownRequests.map((request) => (
                <RequestRow key={request.id} request={request} now={now} />
              ))}
            </ol>
          )
        ) : shownEvents.length === 0 ? (
          <Empty text="As decisões do circuito, da cota e do failover aparecem aqui." />
        ) : (
          <ol className="flex flex-col text-sm" aria-live="polite">
            {shownEvents.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function RequestRow({
  request,
  now,
}: {
  request: RequestEntry;
  now: number | null;
}) {
  const [open, setOpen] = useState(false);
  const provider = PROVIDER_BY_ID[request.provider];
  const path = request.url.replace(/^https:\/\//, "");
  const elapsed =
    request.state === "pending" && now !== null
      ? Math.max(0, now - request.startedAtMs)
      : null;
  const canExpand = request.preview !== null;

  return (
    <li className="border-b border-line last:border-0">
      <button
        type="button"
        disabled={!canExpand}
        aria-expanded={canExpand ? open : undefined}
        onClick={() => setOpen(!open)}
        className="grid w-full grid-cols-12 items-center gap-2 px-4 py-2 text-left text-sm hover:bg-sunken disabled:cursor-default disabled:hover:bg-transparent"
      >
        <span className="col-span-12 flex items-center gap-2 font-mono text-xs text-faint sm:col-span-2">
          <Icon
            as={IconChevronRight}
            className={`size-3.5 transition-transform ${open ? "rotate-90" : ""} ${canExpand ? "" : "invisible"}`}
          />
          <time dateTime={request.startedAt}>
            {time.format(new Date(request.startedAt))}
          </time>
        </span>
        <span className="col-span-12 flex min-w-0 items-center gap-2 sm:col-span-5">
          <ProviderDot id={request.provider} />
          <span className={`font-medium ${PROVIDER_TEXT[request.provider]}`}>
            {provider.name}
          </span>
          <span className="truncate font-mono text-xs text-muted">
            GET {path}
          </span>
        </span>
        <span className="col-span-9 flex flex-wrap items-center gap-1 sm:col-span-3">
          {request.state === "pending" ? (
            <Tag tone="accent">
              <Icon as={IconLoader2} className="size-3 animate-spin" />
              pendente
            </Tag>
          ) : (
            request.outcome && (
              <Tag tone={OUTCOME_TONE[request.outcome]}>
                {OUTCOME_LABELS[request.outcome]}
              </Tag>
            )
          )}
          {request.status !== null && <Tag>HTTP {request.status}</Tag>}
          {request.probe && <Tag tone="warn">sonda</Tag>}
          {request.simulated ? (
            <Tag tone="accent">
              <Icon as={IconSparkles} className="size-3" />
              simulado
            </Tag>
          ) : (
            request.state !== "blocked" && <Tag>rede real</Tag>
          )}
        </span>
        <span className="col-span-3 text-right font-mono text-xs sm:col-span-2">
          {request.state === "blocked" ? (
            <span className="text-ok">0 ms · evitada</span>
          ) : elapsed !== null ? (
            <span className="text-accent">{elapsed} ms…</span>
          ) : (
            <>
              {request.latencyMs ?? "—"} ms
              {request.bytes !== null && (
                <span className="block text-faint">{request.bytes} B</span>
              )}
            </>
          )}
        </span>
        {request.note && (
          <span className="col-span-12 pl-6 text-xs text-muted">
            {request.note}
          </span>
        )}
      </button>
      {open && request.preview !== null && (
        <pre className="mx-4 mb-3 max-h-60 overflow-auto rounded-lg border border-line bg-sunken p-3 font-mono text-xs">
          {pretty(request.preview)}
        </pre>
      )}
    </li>
  );
}

function EventRow({ event }: { event: LogEvent }) {
  const level = LEVEL[event.level];
  return (
    <li className="flex gap-2 border-b border-line px-4 py-2 last:border-0">
      <span className={`mt-0.5 ${level.className}`} title={level.label}>
        <Icon as={level.icon} className="size-4" />
        <span className="sr-only">{level.label}</span>
      </span>
      <time
        dateTime={event.at}
        className="mt-0.5 shrink-0 font-mono text-xs text-faint"
      >
        {time.format(new Date(event.at))}
      </time>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        {event.provider && (
          <span className={`font-medium ${PROVIDER_TEXT[event.provider]}`}>
            {PROVIDER_BY_ID[event.provider].name}
          </span>
        )}
        <span>{event.text}</span>
        {event.simulated && (
          <span className="inline-flex items-center gap-0.5 text-xs text-accent">
            <Icon as={IconSparkles} className="size-3" />
            simulado
          </span>
        )}
      </div>
    </li>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-sm text-muted aria-selected:bg-surface aria-selected:font-medium aria-selected:text-ink aria-selected:shadow-sm"
    >
      {children}
    </button>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-xs text-muted aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
    >
      {children}
    </button>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-4 py-6 text-sm text-muted">{text}</p>;
}

function pretty(raw: string) {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}
