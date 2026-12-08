"use client";

import { IconBolt, IconLoader2, IconSearch } from "@tabler/icons-react";
import { useId, useState } from "react";
import { Icon } from "@/components/icon";
import { STRATEGIES, type Strategy } from "@/lib/cep/client";
import { userMessage } from "@/lib/errors/catalog";
import { STRATEGY_LABELS } from "@/lib/ui/labels";
import { formatCep, parseCep } from "@/lib/validation/cep";

const SAMPLES = [
  { cep: "01001-000", hint: "Praça da Sé, SP" },
  { cep: "20040-002", hint: "Centro, RJ" },
  { cep: "70040-010", hint: "Brasília, DF" },
  { cep: "99999-999", hint: "bases divergem" },
  { cep: "00000-000", hint: "não existe" },
];

export const BURST_SIZE = 10;

type Props = {
  pending: boolean;
  bursting: boolean;
  strategy: Strategy;
  onStrategy: (strategy: Strategy) => void;
  onLookup: (cep: string) => void;
  onBurst: (cep: string) => void;
};

export function LookupForm({
  pending,
  bursting,
  strategy,
  onStrategy,
  onLookup,
  onBurst,
}: Props) {
  const [value, setValue] = useState("01001-000");
  const [showError, setShowError] = useState(false);
  const inputId = useId();
  const errorId = useId();
  const cep = parseCep(value);
  const busy = pending || bursting;

  const submit = (run: (cep: string) => void) => {
    if (!cep) {
      setShowError(true);
      return;
    }
    run(cep);
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(onLookup);
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor={inputId} className="text-sm font-medium">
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
            className="h-11 rounded-lg border border-line bg-surface px-3 font-mono text-lg tracking-wider outline-none focus:border-accent focus:ring-2 focus:ring-accent-soft aria-invalid:border-bad"
            placeholder="00000-000"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-4 font-medium text-surface hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon
              as={pending && !bursting ? IconLoader2 : IconSearch}
              className={pending ? "animate-spin" : ""}
            />
            Buscar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => submit(onBurst)}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-surface px-4 font-medium hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon
              as={bursting ? IconLoader2 : IconBolt}
              className={bursting ? "animate-spin" : ""}
            />
            Rajada ×{BURST_SIZE}
          </button>
        </div>
      </div>
      {showError && (
        <p id={errorId} className="-mt-2 text-sm text-bad">
          {userMessage("invalid_cep")}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Exemplos:</span>
        {SAMPLES.map((sample) => (
          <button
            key={sample.cep}
            type="button"
            onClick={() => {
              setValue(sample.cep);
              setShowError(false);
            }}
            className="rounded-md border border-line px-2 py-1 hover:bg-sunken"
          >
            <span className="font-mono">{sample.cep}</span>{" "}
            <span className="text-faint">· {sample.hint}</span>
          </button>
        ))}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">
          Estratégia de roteamento
        </legend>
        <div className="flex flex-wrap gap-1 rounded-lg bg-sunken p-1">
          {STRATEGIES.map((option) => (
            <label
              key={option}
              className="flex-1 cursor-pointer rounded-md px-3 py-1.5 text-center text-sm whitespace-nowrap text-muted has-checked:bg-surface has-checked:font-medium has-checked:text-ink has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-accent"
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
        <p className="text-sm text-muted">
          {STRATEGY_LABELS[strategy].description}
        </p>
      </fieldset>
    </form>
  );
}
