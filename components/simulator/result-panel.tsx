"use client";

import {
  IconAlertTriangle,
  IconMapPin,
  IconSearchOff,
  IconSparkles,
} from "@tabler/icons-react";
import { useState } from "react";
import { Icon } from "@/components/icon";
import {
  Card,
  PROVIDER_BAR,
  ProviderDot,
  Tag,
  type Tone,
} from "@/components/ui";
import type { Attempt, AttemptOutcome, LookupResult } from "@/lib/cep/client";
import { PROVIDER_BY_ID } from "@/lib/cep/providers";
import { ERROR_CATALOG, userMessage } from "@/lib/errors/catalog";
import { OUTCOME_LABELS, STRATEGY_LABELS } from "@/lib/ui/labels";
import { type Address, formatCep } from "@/lib/validation/cep";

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

export function ResultPanel({ result }: { result: LookupResult | null }) {
  if (!result) {
    return (
      <Card title="Resultado">
        <p className="text-sm text-muted">
          Faça uma busca. Depois, ligue falhas nos provedores e veja o circuito
          abrir, o failover agir e a mensagem que o usuário recebe.
        </p>
      </Card>
    );
  }

  return (
    <Card
      title="Resultado"
      action={
        <span className="text-xs text-muted">
          {STRATEGY_LABELS[result.strategy].name} · {result.totalMs} ms no total
        </span>
      }
    >
      <div className="flex flex-col gap-5">
        <UserView result={result} />
        <Timeline result={result} />
        <ParseView
          attempts={result.attempts.filter((a) => a.rawText !== null)}
        />
      </div>
    </Card>
  );
}

/** O que a pessoa usando o app vê: endereço ou uma frase do catálogo, nunca a mensagem técnica. */
function UserView({ result }: { result: LookupResult }) {
  if (result.status === "found" && result.address) {
    return <AddressView address={result.address} />;
  }
  const failed = result.status === "failed";
  return (
    <div
      className={`flex gap-3 rounded-lg p-3 ${failed ? "bg-bad-soft text-bad" : "bg-sunken text-ink"}`}
    >
      <Icon
        as={failed ? IconAlertTriangle : IconSearchOff}
        className="mt-0.5 shrink-0"
      />
      <div className="flex flex-col gap-1">
        <p className="font-medium">{userMessage(result.errorCode ?? "")}</p>
        <p className="text-xs opacity-80">
          Para o time: <code className="font-mono">{result.errorCode}</code> —{" "}
          {result.errorCode ? ERROR_CATALOG[result.errorCode].tech : ""}
        </p>
      </div>
    </div>
  );
}

function AddressView({ address }: { address: Address }) {
  const provider = PROVIDER_BY_ID[address.source.provider];
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-ok-soft p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ok">
        <Icon as={IconMapPin} />
        <span className="font-medium">Endereço encontrado</span>
        <span>
          via <strong>{provider.name}</strong>
          {address.source.upstream && (
            <> (que buscou em {address.source.upstream})</>
          )}
        </span>
      </div>
      <p className="text-lg font-semibold">
        {address.street ?? "Logradouro não informado"}
        {address.complement && (
          <span className="font-normal text-muted">
            {" "}
            · {address.complement}
          </span>
        )}
      </p>
      <p className="text-muted">
        {[
          address.neighborhood,
          `${address.city} / ${address.state}`,
          formatCep(address.cep),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="flex flex-wrap gap-2 text-xs text-muted">
        {address.ibgeCode && <Tag>IBGE {address.ibgeCode}</Tag>}
        {address.ddd && <Tag>DDD {address.ddd}</Tag>}
        {address.location && (
          <Tag>
            {address.location.latitude.toFixed(4)},{" "}
            {address.location.longitude.toFixed(4)}
          </Tag>
        )}
      </div>
    </div>
  );
}

/** Cada tentativa, na ordem, com a latência em barra proporcional. */
function Timeline({ result }: { result: LookupResult }) {
  const max = Math.max(1, ...result.attempts.map((a) => a.latencyMs ?? 0));
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">
        Tentativas ({result.attempts.length})
      </h3>
      <ol className="flex flex-col gap-1.5">
        {result.attempts.map((attempt, index) => (
          <li
            key={`${attempt.provider}-${index}`}
            className="grid grid-cols-12 items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm"
          >
            <span className="col-span-4 flex items-center gap-2 sm:col-span-3">
              <ProviderDot id={attempt.provider} />
              {PROVIDER_BY_ID[attempt.provider].name}
            </span>
            <span className="col-span-8 flex flex-wrap items-center gap-1 sm:col-span-4">
              <Tag tone={OUTCOME_TONE[attempt.outcome]}>
                {OUTCOME_LABELS[attempt.outcome]}
              </Tag>
              {attempt.status !== null && <Tag>HTTP {attempt.status}</Tag>}
              {attempt.probe && <Tag tone="warn">sonda</Tag>}
              {attempt.simulated && (
                <Tag tone="accent">
                  <Icon as={IconSparkles} className="size-3" />
                  simulado
                </Tag>
              )}
            </span>
            <span className="col-span-9 h-2 overflow-hidden rounded-full bg-sunken sm:col-span-4">
              {attempt.latencyMs !== null && (
                <span
                  className={`block h-full rounded-full ${PROVIDER_BAR[attempt.provider]}`}
                  style={{ width: `${(attempt.latencyMs / max) * 100}%` }}
                />
              )}
            </span>
            <span className="col-span-3 text-right font-mono text-xs text-muted sm:col-span-1">
              {attempt.latencyMs === null ? "0 ms" : `${attempt.latencyMs} ms`}
            </span>
          </li>
        ))}
      </ol>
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

/** Resposta bruta de cada provedor ao lado do contrato normalizado: o parse, visível. */
function ParseView({ attempts }: { attempts: Attempt[] }) {
  const [selected, setSelected] = useState(0);
  if (attempts.length === 0) return null;
  const attempt = attempts[Math.min(selected, attempts.length - 1)];
  const provider = PROVIDER_BY_ID[attempt.provider];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Parse: bruto → normalizado</h3>
        <div
          role="tablist"
          aria-label="Resposta de qual provedor"
          className="flex gap-1 rounded-lg bg-sunken p-1"
        >
          {attempts.map((a, index) => (
            <button
              key={`${a.provider}-${index}`}
              type="button"
              role="tab"
              aria-selected={index === selected}
              onClick={() => setSelected(index)}
              className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs text-muted aria-selected:bg-surface aria-selected:text-ink aria-selected:shadow-sm"
            >
              <ProviderDot id={a.provider} />
              {PROVIDER_BY_ID[a.provider].name}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <CodeBlock
          title={`${provider.name} · HTTP ${attempt.status}`}
          subtitle={`Não encontrado = ${provider.notFoundShape}`}
          code={pretty(attempt.rawText ?? "")}
        />
        <CodeBlock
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

function CodeBlock({
  title,
  subtitle,
  code,
}: {
  title: string;
  subtitle: string;
  code: string;
}) {
  return (
    <figure className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line">
      <figcaption className="flex flex-col border-b border-line bg-sunken px-3 py-1.5">
        <span className="text-xs font-medium">{title}</span>
        <span className="truncate text-xs text-faint">{subtitle}</span>
      </figcaption>
      <pre className="max-h-72 overflow-auto p-3 font-mono text-xs leading-relaxed">
        {code}
      </pre>
    </figure>
  );
}
