"use client";

import {
  IconActivity,
  IconBolt,
  IconLoader2,
  IconPlayerStop,
  IconSearch,
} from "@tabler/icons-react";
import { useId, useState } from "react";
import { Button, Panel } from "@/components/app/ui";
import { Icon } from "@/components/icon";
import {
  BURST_SIZE,
  CONTINUOUS_INTERVAL_MS,
  CONTINUOUS_MAX,
  STRATEGIES,
  type Strategy,
  type TrafficState,
} from "@/lib/cep/client";
import { userMessage } from "@/lib/errors/catalog";
import { STRATEGY_LABELS } from "@/lib/ui/labels";
import { formatCep, parseCep } from "@/lib/validation/cep";

const EXAMPLES = [
  { cep: "01001-000", place: "Praça da Sé, SP" },
  { cep: "20040-002", place: "Centro, RJ" },
  { cep: "70040-010", place: "Brasília, DF" },
  { cep: "99999-999", place: "bases divergem" },
  { cep: "00000-000", place: "não existe" },
];

type Props = {
  pending: boolean;
  traffic: TrafficState;
  strategy: Strategy;
  onStrategy: (strategy: Strategy) => void;
  onLookup: (cep: string) => void;
  onBurst: (cep: string) => void;
  onContinuous: (cep: string) => void;
  onStop: () => void;
};

export function SearchPanel({
  pending,
  traffic,
  strategy,
  onStrategy,
  onLookup,
  onBurst,
  onContinuous,
  onStop,
}: Props) {
  const [value, setValue] = useState("01001-000");
  const [showError, setShowError] = useState(false);
  const inputId = useId();
  const errorId = useId();
  const cep = parseCep(value);
  const running = traffic.mode !== "idle";
  const busy = pending || running;

  const submit = (run: (cep: string) => void) => {
    if (!cep) {
      setShowError(true);
      return;
    }
    run(cep);
  };

  return (
    <Panel label="Busca" className="flex shrink-0 flex-col gap-2.5 p-3.5">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit(onLookup);
        }}
      >
        <div
          className={`flex h-11 min-w-48 flex-1 items-center gap-2.5 rounded-lg border bg-surface px-3 transition-colors focus-within:border-accent ${showError ? "border-bad-strong" : "border-field"}`}
        >
          <label htmlFor={inputId} className="text-xs font-semibold text-muted">
            CEP
          </label>
          <input
            id={inputId}
            inputMode="numeric"
            autoComplete="postal-code"
            value={value}
            maxLength={9}
            aria-invalid={showError}
            aria-describedby={showError ? errorId : undefined}
            onChange={(event) => {
              setValue(formatCep(event.target.value));
              setShowError(false);
            }}
            onBlur={() => setShowError(value !== "" && !cep)}
            placeholder="00000-000"
            className="min-w-0 flex-1 border-0 bg-transparent font-mono text-lg text-ink outline-none"
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={busy}
          className="shine"
        >
          <Icon
            as={pending && !running ? IconLoader2 : IconSearch}
            className={pending && !running ? "animate-spin" : ""}
          />
          Buscar
        </Button>
        {running ? (
          <Button
            size="lg"
            onClick={onStop}
            className="border-bad-line bg-bad-soft text-bad hover:bg-bad-soft"
          >
            <Icon as={IconPlayerStop} />
            Parar ({traffic.sent}/{traffic.max})
          </Button>
        ) : (
          <>
            <Button
              size="lg"
              disabled={busy}
              title={`${BURST_SIZE} buscas seguidas, sem pausa`}
              onClick={() => submit(onBurst)}
              className="text-body"
            >
              <Icon as={IconBolt} />
              Rajada ×{BURST_SIZE}
            </Button>
            <Button
              size="lg"
              disabled={busy}
              title={`Até ${CONTINUOUS_MAX} buscas, uma a cada ${CONTINUOUS_INTERVAL_MS / 1000} s; o intervalo dobra quando todos os provedores falham`}
              onClick={() => submit(onContinuous)}
              className="text-body"
            >
              <Icon as={IconActivity} />
              Tráfego contínuo
            </Button>
          </>
        )}
      </form>

      {showError && (
        <p id={errorId} className="m-0 animate-fade-up text-xs text-bad">
          {userMessage("invalid_cep")}
        </p>
      )}

      {running && (
        <div className="flex animate-fade-up flex-col gap-1" aria-live="polite">
          <p className="m-0 flex items-center gap-2 text-xs text-accent">
            <Icon as={IconLoader2} size="sm" className="animate-spin" />
            {traffic.mode === "burst"
              ? `Rajada: ${traffic.sent} de ${traffic.max} buscas`
              : `Tráfego contínuo: ${traffic.sent} de ${traffic.max} buscas, uma a cada ${traffic.intervalMs / 1000} s${traffic.intervalMs > CONTINUOUS_INTERVAL_MS ? " (recuando após falha)" : ""}`}
          </p>
          <div className="h-0.5 overflow-hidden rounded-full bg-track">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500 ease-snappy"
              style={{ width: `${(traffic.sent / traffic.max) * 100}%` }}
            />
          </div>
        </div>
      )}

      <ul
        aria-label="Exemplos de CEP"
        className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0"
      >
        {EXAMPLES.map((example) => (
          <li key={example.cep}>
            <button
              type="button"
              onClick={() => {
                setValue(example.cep);
                setShowError(false);
              }}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-sunken px-2 text-micro text-muted transition-colors hover:border-line-strong hover:bg-surface"
            >
              <span className="font-mono font-medium text-ink">
                {example.cep}
              </span>
              {example.place}
            </button>
          </li>
        ))}
      </ul>

      <fieldset className="m-0 flex flex-wrap items-center gap-x-3.5 gap-y-2 border-0 p-0">
        <legend className="sr-only">Estratégia de roteamento</legend>
        <div className="flex flex-wrap gap-0.5 rounded-lg bg-track p-0.75">
          {STRATEGIES.map((option) => (
            <label
              key={option}
              className="relative flex h-7.5 cursor-pointer items-center rounded-md px-3 text-body font-medium whitespace-nowrap text-muted transition-colors has-checked:bg-surface has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent hover:text-ink"
            >
              <input
                type="radio"
                name="strategy"
                value={option}
                checked={strategy === option}
                onChange={() => onStrategy(option)}
                className="sr-only"
              />
              {STRATEGY_LABELS[option].name}
            </label>
          ))}
        </div>
        <p
          key={strategy}
          className="m-0 min-w-0 flex-1 animate-fade-in text-xs text-muted"
        >
          {STRATEGY_LABELS[strategy].description}
        </p>
      </fieldset>
    </Panel>
  );
}
