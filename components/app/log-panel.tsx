"use client";

import {
  IconAlertTriangle,
  IconChevronRight,
  IconCircleCheck,
  IconCircleX,
  IconInfoCircle,
  IconPlayerPause,
  IconPlayerPlay,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";
import { OUTCOME_TONE } from "@/components/app/result-panel";
import {
  Button,
  Chip,
  Eyebrow,
  Panel,
  PROVIDER_TEXT,
  ProviderDot,
} from "@/components/app/ui";
import { isFresh } from "@/components/app/use-cep-client";
import { Icon } from "@/components/icon";
import type { LogEvent, LogLevel, RequestEntry } from "@/lib/cep/client";
import { PROVIDER_BY_ID, PROVIDERS } from "@/lib/cep/providers";
import { OUTCOME_LABELS } from "@/lib/ui/labels";
import type { ProviderId } from "@/lib/validation/cep";

type Tab = "requests" | "decisions";
type Filter = "all" | ProviderId;

const LEVEL: Record<
  LogLevel,
  { icon: typeof IconInfoCircle; className: string; label: string }
> = {
  info: { icon: IconInfoCircle, className: "text-muted", label: "info" },
  success: { icon: IconCircleCheck, className: "text-ok-strong", label: "ok" },
  warn: { icon: IconAlertTriangle, className: "text-warn", label: "aviso" },
  error: { icon: IconCircleX, className: "text-bad-strong", label: "erro" },
};

const clock = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number, size = 2) => String(n).padStart(size, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${Math.floor(d.getMilliseconds() / 100)}`;
};

const shortUrl = (url: string) => url.replace(/^https?:\/\//, "");

type Props = {
  log: LogEvent[];
  requests: RequestEntry[];
  now: number | null;
  onClear: () => void;
};

export function LogPanel({ log, requests, now, onClear }: Props) {
  const [tab, setTab] = useState<Tab>("requests");
  const [filter, setFilter] = useState<Filter>("all");
  const [frozen, setFrozen] = useState<{
    log: LogEvent[];
    requests: RequestEntry[];
  } | null>(null);

  const source = frozen ?? { log, requests };
  const keep = (p: ProviderId | null) => filter === "all" || p === filter;
  const reqRows = source.requests.filter((r) => keep(r.provider));
  const decRows = source.log.filter((e) => keep(e.provider));
  const pendingCount = requests.filter((r) => r.state === "pending").length;
  const rows = tab === "requests" ? reqRows : decRows;

  return (
    <Panel
      label="Log ao vivo"
      className="flex min-h-96 flex-col overflow-hidden app:min-h-0 app:flex-1"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-divider px-3.5 py-2.5">
        <Eyebrow>Log</Eyebrow>
        <div
          role="tablist"
          aria-label="Tipo de log"
          className="flex gap-0.5 rounded-lg bg-track p-0.5"
        >
          <LogTab
            active={tab === "requests"}
            onClick={() => setTab("requests")}
          >
            Requisições <span className="font-mono">({reqRows.length})</span>
          </LogTab>
          <LogTab
            active={tab === "decisions"}
            onClick={() => setTab("decisions")}
          >
            Decisões <span className="font-mono">({decRows.length})</span>
          </LogTab>
        </div>
        <fieldset className="m-0 flex flex-wrap gap-1 border-0 p-0">
          <legend className="sr-only">Filtrar por provedor</legend>
          <FilterChip
            active={filter === "all"}
            onClick={() => setFilter("all")}
          >
            <span className="size-2 rounded-full bg-faint" />
            Todos
          </FilterChip>
          {PROVIDERS.map((p) => (
            <FilterChip
              key={p.id}
              active={filter === p.id}
              onClick={() => setFilter(p.id)}
            >
              <ProviderDot id={p.id} size="sm" />
              {p.name}
            </FilterChip>
          ))}
        </fieldset>
        <div className="ml-auto flex gap-1.5">
          <Button
            size="sm"
            aria-pressed={frozen !== null}
            onClick={() => setFrozen(frozen ? null : { log, requests })}
            className={frozen ? "border-warn-line bg-warn-soft text-warn" : ""}
          >
            {frozen ? (
              <Icon as={IconPlayerPlay} size="sm" />
            ) : pendingCount > 0 ? (
              <span
                aria-hidden="true"
                className="size-1.5 animate-pulse-ring rounded-full bg-ok-dot text-ok-dot"
              />
            ) : (
              <Icon as={IconPlayerPause} size="sm" />
            )}
            {frozen ? "Retomar" : "Pausar"}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setFrozen(null);
              onClear();
            }}
          >
            <Icon as={IconTrash} size="sm" />
            Limpar
          </Button>
        </div>
      </div>

      {frozen && (
        <p className="m-0 animate-fade-in border-b border-warn-line bg-warn-soft px-3.5 py-1 text-micro text-warn">
          Log pausado: as chamadas continuam, mas a lista não atualiza até
          retomar.
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {rows.length === 0 ? (
          <p className="m-0 p-6 text-center text-body text-muted">
            {tab === "requests"
              ? "Nenhuma requisição ainda. Cada chamada aparece aqui com URL, status, latência e corpo."
              : "Nenhuma decisão ainda. O circuito, a cota e o failover explicam aqui o que fizeram."}
          </p>
        ) : tab === "requests" ? (
          <ol className="m-0 list-none p-0">
            {reqRows.map((entry) => (
              <RequestRow
                key={entry.id}
                entry={entry}
                now={now}
                fresh={!frozen && isFresh(entry.startedAtMs, now)}
              />
            ))}
          </ol>
        ) : (
          <ol className="m-0 list-none p-0">
            {decRows.map((event) => (
              <DecisionRow
                key={event.id}
                event={event}
                fresh={!frozen && isFresh(Date.parse(event.at), now)}
              />
            ))}
          </ol>
        )}
      </div>
    </Panel>
  );
}

function LogTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-all ${active ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"}`}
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
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="inline-flex h-6.5 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-micro font-medium text-ink-3 transition-colors hover:border-line-strong aria-pressed:border-accent-line aria-pressed:bg-accent-soft aria-pressed:text-ink"
    >
      {children}
    </button>
  );
}

function ProviderName({ id }: { id: ProviderId | null }) {
  if (!id) return <span className="w-17 shrink-0 text-xs text-muted">App</span>;
  return (
    <span
      className={`w-17 shrink-0 text-xs font-semibold ${PROVIDER_TEXT[id]}`}
    >
      {PROVIDER_BY_ID[id].name}
    </span>
  );
}

function DecisionRow({ event, fresh }: { event: LogEvent; fresh: boolean }) {
  const level = LEVEL[event.level];
  return (
    <li
      className={`flex min-h-9 items-start gap-2.5 border-b border-divider px-3.5 py-2 ${fresh ? "animate-row-in" : ""}`}
    >
      <span className={`mt-0.5 ${level.className}`}>
        <Icon as={level.icon} size="sm" />
        <span className="sr-only">{level.label}</span>
      </span>
      <time
        dateTime={event.at}
        className="mt-px shrink-0 font-mono text-micro text-faint"
      >
        {clock(event.at)}
      </time>
      <ProviderName id={event.provider} />
      <span className="min-w-0 flex-1 text-xs text-ink">
        {event.text}
        {event.simulated && (
          <Chip tone="accent" className="ml-1.5 align-middle">
            simulado
          </Chip>
        )}
      </span>
    </li>
  );
}

function RequestRow({
  entry,
  now,
  fresh,
}: {
  entry: RequestEntry;
  now: number | null;
  fresh: boolean;
}) {
  const [open, setOpen] = useState(false);
  const elapsed =
    entry.state === "pending"
      ? now === null
        ? null
        : Math.max(0, now - entry.startedAtMs)
      : entry.latencyMs;
  const canExpand = entry.preview !== null;
  const status =
    entry.state === "pending" ? (
      <Chip tone="accent">
        <span className="size-1.5 animate-live rounded-full bg-accent" />
        pendente
      </Chip>
    ) : entry.state === "blocked" ? (
      <Chip tone="warn">evitada</Chip>
    ) : entry.outcome ? (
      <Chip tone={OUTCOME_TONE[entry.outcome]}>
        {entry.status !== null && entry.outcome !== "aborted"
          ? entry.status
          : OUTCOME_LABELS[entry.outcome]}
      </Chip>
    ) : null;

  return (
    <li className={`border-b border-divider ${fresh ? "animate-row-in" : ""}`}>
      <button
        type="button"
        disabled={!canExpand}
        aria-expanded={canExpand ? open : undefined}
        onClick={() => setOpen(!open)}
        className="flex min-h-9 w-full flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-1.5 text-left transition-colors enabled:hover:bg-sunken disabled:cursor-default"
      >
        <span
          className={`text-faint transition-transform duration-200 ${open ? "rotate-90" : ""} ${canExpand ? "" : "invisible"}`}
        >
          <Icon as={IconChevronRight} size="sm" />
        </span>
        <time
          dateTime={entry.startedAt}
          className="shrink-0 font-mono text-micro text-faint"
        >
          {clock(entry.startedAt)}
        </time>
        <ProviderName id={entry.provider} />
        <span className="shrink-0 rounded-sm bg-chip px-1 font-mono text-nano font-medium text-ink-3">
          GET
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-micro text-ink-3">
          {shortUrl(entry.url)}
        </span>
        {entry.probe && <Chip tone="warn">sonda</Chip>}
        {entry.simulated && <Chip tone="accent">simulado</Chip>}
        {status}
        <span className="w-15 shrink-0 text-right font-mono text-micro text-ink-3">
          {elapsed === null ? "—" : `${Math.round(elapsed)} ms`}
        </span>
      </button>
      {entry.note && (
        <p className="m-0 -mt-1 px-3.5 pb-1.5 pl-10 text-micro text-muted">
          {entry.note}
        </p>
      )}
      {open && canExpand && (
        <div className="animate-fade-up px-3.5 pb-2.5 pl-10">
          {entry.preview && (
            <pre className="m-0 max-h-40 overflow-auto rounded-md bg-sunken px-2.5 py-2 font-mono text-micro whitespace-pre-wrap text-ink">
              {entry.preview}
              {entry.bytes !== null && (
                <span className="block pt-1 text-faint">
                  {entry.bytes} bytes
                </span>
              )}
            </pre>
          )}
        </div>
      )}
    </li>
  );
}
