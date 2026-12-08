"use client";

import {
  IconAlertTriangle,
  IconMapPin,
  IconSearchOff,
  IconSparkles,
} from "@tabler/icons-react";
import { useState } from "react";
import {
  Chip,
  Eyebrow,
  Panel,
  PROVIDER_BG,
  PROVIDER_TEXT,
  ProviderDot,
  type Tone,
} from "@/components/app/ui";
import { Icon } from "@/components/icon";
import type { Attempt, AttemptOutcome, LookupResult } from "@/lib/cep/client";
import { PROVIDER_BY_ID } from "@/lib/cep/providers";
import { ERROR_CATALOG, userMessage } from "@/lib/errors/catalog";
import { OUTCOME_LABELS, STRATEGY_LABELS } from "@/lib/ui/labels";
import { formatCep } from "@/lib/validation/cep";

export const OUTCOME_TONE: Record<AttemptOutcome, Tone> = {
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

type Tab = "attempts" | "raw";

export function ResultPanel({ result }: { result: LookupResult | null }) {
  const [tab, setTab] = useState<Tab>("attempts");

  return (
    <Panel
      label="Resultado"
      className="flex shrink-0 flex-col gap-3 p-3.5 app:h-72"
    >
      <div className="flex min-h-7 flex-wrap items-center gap-2.5">
        <Eyebrow>Resultado</Eyebrow>
        <div
          role="tablist"
          aria-label="Visão do resultado"
          className="flex gap-0.5 sm:ml-2"
        >
          <TabButton
            active={tab === "attempts"}
            onClick={() => setTab("attempts")}
          >
            Tentativas{result ? ` (${result.attempts.length})` : ""}
          </TabButton>
          <TabButton active={tab === "raw"} onClick={() => setTab("raw")}>
            Bruto → normalizado
          </TabButton>
        </div>
        {result && (
          <span
            key={result.id}
            className="ml-auto animate-fade-in font-mono text-xs text-muted"
          >
            {STRATEGY_LABELS[result.strategy].name} · {result.totalMs} ms no
            total
          </span>
        )}
      </div>

      {!result ? (
        <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line-strong p-6">
          <p className="m-0 max-w-96 text-center text-body text-muted">
            Faça uma busca. Depois, ligue falhas nos provedores e veja o
            circuito abrir, o failover agir e a mensagem que o usuário recebe.
          </p>
        </div>
      ) : (
        <div
          key={result.id}
          className="grid min-h-0 flex-1 gap-3.5 lg:grid-result"
        >
          <UserView result={result} />
          <div key={tab} className="flex min-h-0 animate-fade-in flex-col">
            {tab === "attempts" ? (
              <Attempts result={result} />
            ) : (
              <RawView attempts={result.attempts} />
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

function TabButton({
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
      className={`h-7 rounded-md border px-2.5 text-xs font-medium transition-colors ${active ? "border-line-strong bg-surface text-ink" : "border-transparent text-muted hover:text-ink"}`}
    >
      {children}
    </button>
  );
}

/** O que a pessoa usando o app vê: o endereço ou uma frase do catálogo. */
function UserView({ result }: { result: LookupResult }) {
  if (result.status === "found" && result.address) {
    const address = result.address;
    const provider = PROVIDER_BY_ID[address.source.provider];
    return (
      <div className="flex min-h-0 animate-rise flex-col gap-1.5 overflow-y-auto rounded-xl border border-ok-card-line bg-ok-card p-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-ok">
          <Icon as={IconMapPin} size="sm" />
          Endereço encontrado via
          <strong className={PROVIDER_TEXT[provider.id]}>
            {provider.name}
          </strong>
          {address.source.upstream && (
            <span className="font-normal">
              (buscou em {address.source.upstream})
            </span>
          )}
        </div>
        <p className="m-0 mt-1.5 text-xl leading-7 font-semibold tracking-tight">
          {address.street ?? "Logradouro não informado"}
        </p>
        {address.complement && (
          <p className="m-0 text-body text-ok-ink">{address.complement}</p>
        )}
        <p className="m-0 text-body text-ink">
          {[address.neighborhood, `${address.city} / ${address.state}`]
            .filter(Boolean)
            .join(" · ")}{" "}
          · <span className="font-mono">{formatCep(address.cep)}</span>
        </p>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
          {address.ibgeCode && <AddressTag>IBGE {address.ibgeCode}</AddressTag>}
          {address.ddd && <AddressTag>DDD {address.ddd}</AddressTag>}
          {address.location && (
            <AddressTag>
              {address.location.latitude.toFixed(4)},{" "}
              {address.location.longitude.toFixed(4)}
            </AddressTag>
          )}
          <AddressTag>source: {address.source.provider}</AddressTag>
        </div>
      </div>
    );
  }

  const failed = result.status === "failed";
  const code = result.errorCode ?? "all_providers_unavailable";
  return (
    <div
      className={`flex min-h-0 animate-rise flex-col gap-2 overflow-y-auto rounded-xl border p-4 ${failed ? "border-bad-line bg-bad-soft" : "border-line bg-sunken"}`}
    >
      <div
        className={`flex items-center gap-1.5 text-xs font-medium ${failed ? "text-bad" : "text-ink-3"}`}
      >
        <Icon as={failed ? IconAlertTriangle : IconSearchOff} size="sm" />
        {failed ? "Nenhum provedor atendeu" : "CEP não encontrado"}
      </div>
      <p className="m-0 text-lg leading-6 font-semibold">{userMessage(code)}</p>
      <p className="m-0 mt-auto text-xs text-ink-3">
        Para o time: <code className="font-mono">{code}</code> —{" "}
        {ERROR_CATALOG[code].tech}
      </p>
    </div>
  );
}

function AddressTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-md border border-ok-card-line bg-surface px-1.5 py-0.5 font-mono text-micro text-ok-ink">
      {children}
    </span>
  );
}

/** Uma frase que resume o que aconteceu, montada a partir das tentativas. */
function summary(result: LookupResult): string {
  const name = (id: string) =>
    PROVIDER_BY_ID[id as keyof typeof PROVIDER_BY_ID].name;
  const aborted = result.attempts.filter((a) => a.outcome === "aborted");
  const skipped = result.attempts.filter(
    (a) => a.outcome === "circuit_open" || a.outcome === "quota_exhausted",
  );
  const failed = result.attempts.filter(
    (a) => ERROR_CATALOG[a.outcome as keyof typeof ERROR_CATALOG]?.tripsBreaker,
  );
  const parts: string[] = [];
  if (result.servedBy) {
    parts.push(
      result.strategy === "race"
        ? `${name(result.servedBy)} respondeu primeiro.`
        : result.strategy === "compare"
          ? `${name(result.servedBy)} foi o mais rápido entre os que encontraram.`
          : `Respondido por ${name(result.servedBy)}.`,
    );
  }
  if (aborted.length > 0) {
    parts.push(
      `${aborted.map((a) => name(a.provider)).join(" e ")} ${aborted.length > 1 ? "foram cancelados" : "foi cancelado"} e não conta${aborted.length > 1 ? "m" : ""} como falha.`,
    );
  }
  if (skipped.length > 0) {
    parts.push(
      `${skipped.map((a) => name(a.provider)).join(" e ")} ${skipped.length > 1 ? "foram pulados" : "foi pulado"} sem tocar a rede.`,
    );
  }
  if (failed.length > 0) {
    parts.push(
      `${failed.length} ${failed.length > 1 ? "falhas contaram" : "falha contou"} para o circuito.`,
    );
  }
  if (result.status === "not_found") {
    parts.push("Não encontrado é resposta de domínio, não falha.");
  }
  return parts.join(" ");
}

function Attempts({ result }: { result: LookupResult }) {
  const max = Math.max(1, ...result.attempts.map((a) => a.latencyMs ?? 0));
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <ol className="m-0 flex min-h-0 list-none flex-col gap-2 overflow-y-auto p-0">
        {result.attempts.map((attempt, index) => (
          <li
            key={`${attempt.provider}-${index}`}
            style={{ animationDelay: `${120 + index * 70}ms` }}
            className="flex min-h-11 shrink-0 animate-slide-in flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-line px-3 py-1.5"
          >
            <ProviderDot id={attempt.provider} size="sm" />
            <span className="w-19 text-body font-medium">
              {PROVIDER_BY_ID[attempt.provider].name}
            </span>
            <Chip tone={OUTCOME_TONE[attempt.outcome]}>
              {OUTCOME_LABELS[attempt.outcome]}
            </Chip>
            {attempt.probe && <Chip tone="warn">sonda</Chip>}
            {attempt.simulated && (
              <Chip tone="accent">
                <Icon as={IconSparkles} size="sm" />
                simulado
              </Chip>
            )}
            <span className="w-16 font-mono text-micro text-muted">
              {attempt.status === null ? "—" : `HTTP ${attempt.status}`}
            </span>
            <div className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-divider">
              {attempt.latencyMs !== null && (
                <div
                  style={{
                    width: `${(attempt.latencyMs / max) * 100}%`,
                    animationDelay: `${120 + index * 70}ms`,
                  }}
                  className={`h-full origin-left animate-grow-x rounded-full ${PROVIDER_BG[attempt.provider]}`}
                />
              )}
            </div>
            <span className="w-14 text-right font-mono text-xs text-ink-3">
              {attempt.latencyMs === null ? "0 ms" : `${attempt.latencyMs} ms`}
            </span>
          </li>
        ))}
      </ol>
      <p className="m-0 mt-auto text-xs text-muted">{summary(result)}</p>
    </div>
  );
}

function pretty(raw: string) {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

/** A resposta bruta ao lado do contrato normalizado: o parse, visível. */
function RawView({ attempts }: { attempts: Attempt[] }) {
  const withBody = attempts.filter((a) => a.rawText !== null);
  const [selected, setSelected] = useState(() => {
    const found = withBody.findIndex((a) => a.outcome === "found");
    return found >= 0 ? found : 0;
  });
  if (withBody.length === 0) {
    return (
      <p className="m-0 text-body text-muted">
        Nenhum provedor devolveu corpo nesta busca: as tentativas foram puladas,
        canceladas ou falharam antes de responder.
      </p>
    );
  }
  const attempt = withBody[Math.min(selected, withBody.length - 1)];
  const provider = PROVIDER_BY_ID[attempt.provider];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {withBody.length > 1 && (
        <fieldset className="m-0 flex gap-1 border-0 p-0">
          <legend className="sr-only">Resposta de qual provedor</legend>
          {withBody.map((a, index) => (
            <button
              key={`${a.provider}-${index}`}
              type="button"
              aria-pressed={index === selected}
              onClick={() => setSelected(index)}
              className="inline-flex h-6.5 items-center gap-1.5 rounded-md border border-line px-2 text-micro text-muted transition-colors aria-pressed:border-accent-line aria-pressed:bg-accent-soft aria-pressed:text-ink"
            >
              <ProviderDot id={a.provider} size="sm" />
              {PROVIDER_BY_ID[a.provider].name}
            </button>
          ))}
        </fieldset>
      )}
      <div
        key={selected}
        className="grid min-h-0 flex-1 animate-fade-in gap-2.5 md:grid-cols-2"
      >
        <CodePane
          title={`${provider.name} · HTTP ${attempt.status}`}
          subtitle={`não encontrado = ${provider.notFoundShape}`}
          code={pretty(attempt.rawText ?? "")}
        />
        <CodePane
          title="Contrato normalizado (Address)"
          subtitle={attempt.detail ?? OUTCOME_LABELS[attempt.outcome]}
          code={
            attempt.address
              ? JSON.stringify(attempt.address, null, 2)
              : `{ "outcome": "${attempt.outcome}" }`
          }
        />
      </div>
    </div>
  );
}

function CodePane({
  title,
  subtitle,
  code,
}: {
  title: string;
  subtitle: string;
  code: string;
}) {
  return (
    <figure className="m-0 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-line">
      <figcaption className="truncate border-b border-line bg-sunken px-2.5 py-1.5 text-micro font-semibold">
        {title} <span className="font-normal text-muted">· {subtitle}</span>
      </figcaption>
      <pre className="m-0 max-h-60 min-h-0 flex-1 overflow-auto px-2.5 py-2 font-mono text-micro text-ink app:max-h-none">
        {code}
      </pre>
    </figure>
  );
}
