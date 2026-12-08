"use client";

import {
  IconArrowsShuffle,
  IconCircuitSwitchOpen,
  IconClock,
  IconGauge,
  IconRefresh,
  IconServerBolt,
  type Icon as TablerIcon,
} from "@tabler/icons-react";
import { useId } from "react";
import { CloseButton, Modal } from "@/components/app/modal";
import { Button, Chip, Switch } from "@/components/app/ui";
import { Icon } from "@/components/icon";
import {
  type ClientSnapshot,
  FEATURES,
  type Feature,
  type Settings,
} from "@/lib/cep/client";
import { FEATURE_LABELS } from "@/lib/ui/labels";
import { currentScenario, SCENARIOS, type Scenario } from "@/lib/ui/scenarios";
import type { ProviderId } from "@/lib/validation/cep";

const FEATURE_ICONS: Record<Feature, TablerIcon> = {
  circuitBreaker: IconCircuitSwitchOpen,
  localQuota: IconGauge,
  failover: IconArrowsShuffle,
  timeout: IconClock,
  serverLimit: IconServerBolt,
};

type Param = {
  key: keyof Settings;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  /** Valor guardado → valor do controle (cooldown fica em ms, o controle em s). */
  scale: number;
  unit: string;
};

const PARAMS: Param[] = [
  {
    key: "failureThreshold",
    label: "Falhas para abrir",
    hint: "falhas seguidas",
    min: 1,
    max: 10,
    step: 1,
    scale: 1,
    unit: "",
  },
  {
    key: "cooldownMs",
    label: "Cooldown",
    hint: "aberto antes da sonda",
    min: 5,
    max: 60,
    step: 1,
    scale: 1000,
    unit: " s",
  },
  {
    key: "timeoutMs",
    label: "Timeout",
    hint: "por chamada",
    min: 500,
    max: 10000,
    step: 500,
    scale: 1,
    unit: " ms",
  },
  {
    key: "quotaPerMinute",
    label: "Cota local",
    hint: "chamadas/min por provedor",
    min: 1,
    max: 20,
    step: 1,
    scale: 1,
    unit: "",
  },
  {
    key: "serverLimitPerMinute",
    label: "Limite do servidor",
    hint: "chamadas/min antes do 429",
    min: 1,
    max: 20,
    step: 1,
    scale: 1,
    unit: "",
  },
];

type Props = {
  open: boolean;
  onClose: () => void;
  snapshot: ClientSnapshot;
  onFeature: (feature: Feature, on: boolean) => void;
  onAllFeatures: (on: boolean) => void;
  onScenario: (scenario: Scenario) => void;
  onSettings: (patch: Partial<Settings>) => void;
  onRestore: () => void;
};

export function ResilienceModal({
  open,
  onClose,
  snapshot,
  onFeature,
  onAllFeatures,
  onScenario,
  onSettings,
  onRestore,
}: Props) {
  const titleId = useId();
  const baseId = useId();
  const { features, settings, providers } = snapshot;
  const onCount = FEATURES.filter((f) => features[f]).length;
  const scenario = currentScenario(
    Object.fromEntries(providers.map((p) => [p.id, p.fault])) as Record<
      ProviderId,
      (typeof providers)[number]["fault"]
    >,
  );

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} width="lg">
      <div className="flex items-start gap-3 border-b border-track px-6 pt-5 pb-4">
        <div className="flex-1">
          <h2 id={titleId} className="m-0 text-lg font-semibold">
            Recursos de resiliência
          </h2>
          <p className="m-0 mt-1 text-body text-muted">
            Ligue e desligue cada proteção, aplique um cenário de falha e ajuste
            os limites. As mudanças valem para a próxima busca.
          </p>
        </div>
        <CloseButton onClose={onClose} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-4.5">
        <section className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="m-0 text-body font-semibold">Proteções</h3>
            <Chip
              tone={onCount === 5 ? "ok" : onCount === 0 ? "bad" : "neutral"}
            >
              <span key={onCount} className="inline-block animate-tick">
                {onCount}/5 ligadas
              </span>
            </Chip>
            <div className="ml-auto flex gap-1.5">
              <Button
                size="sm"
                onClick={() => onAllFeatures(true)}
                disabled={onCount === 5}
              >
                Proteção completa
              </Button>
              <Button
                size="sm"
                onClick={() => onAllFeatures(false)}
                disabled={onCount === 0}
              >
                Sem proteção
              </Button>
            </div>
          </div>
          <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2 lg:grid-cols-5">
            {FEATURES.map((feature) => {
              const on = features[feature];
              const descId = `${baseId}-${feature}`;
              return (
                <li
                  key={feature}
                  className="flex flex-col gap-2 rounded-xl border border-line p-3"
                >
                  <div className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={`flex size-7.5 shrink-0 items-center justify-center rounded-lg transition-colors duration-300 ${on ? "bg-ok-soft text-ok" : "bg-canvas text-muted"}`}
                    >
                      <Icon as={FEATURE_ICONS[feature]} />
                    </span>
                    <span className="ml-auto">
                      <Switch
                        checked={on}
                        onChange={(next) => onFeature(feature, next)}
                        label={FEATURE_LABELS[feature].name}
                        describedBy={descId}
                      />
                    </span>
                  </div>
                  <span className="text-body leading-4.5 font-semibold">
                    {FEATURE_LABELS[feature].name}
                  </span>
                  <p
                    id={descId}
                    key={String(on)}
                    className="m-0 animate-fade-in text-xs leading-4.5 text-ink-3"
                  >
                    <span
                      className={`font-medium ${on ? "text-ok" : "text-muted"}`}
                    >
                      {on ? "Ligado." : "Desligado."}
                    </span>{" "}
                    {FEATURE_LABELS[feature][on ? "on" : "off"]}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="m-0 text-body font-semibold">
              Cenários de falha{" "}
              <span className="font-normal text-muted">
                · aplicam a simulação nos três provedores
              </span>
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SCENARIOS.map((s) => {
              const active = scenario?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onScenario(s)}
                  className="h-8 rounded-lg border border-line-strong bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-sunken active:scale-97 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-surface"
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="m-0 text-body font-semibold">Parâmetros</h3>
          <div className="grid gap-x-4.5 gap-y-4 sm:grid-cols-2 lg:grid-cols-5">
            {PARAMS.map((param) => {
              const id = `${baseId}-param-${param.key}`;
              const value = settings[param.key] / param.scale;
              const disabled =
                (param.key === "timeoutMs" && !features.timeout) ||
                ((param.key === "failureThreshold" ||
                  param.key === "cooldownMs") &&
                  !features.circuitBreaker) ||
                (param.key === "quotaPerMinute" && !features.localQuota) ||
                (param.key === "serverLimitPerMinute" && !features.serverLimit);
              return (
                <div
                  key={param.key}
                  className={`flex flex-col gap-1.5 transition-opacity ${disabled ? "opacity-50" : ""}`}
                >
                  <div className="flex items-baseline justify-between">
                    <label htmlFor={id} className="text-xs font-semibold">
                      {param.label}
                    </label>
                    <span className="font-mono text-xs text-ink-3">
                      {value}
                      {param.unit}
                    </span>
                  </div>
                  <input
                    id={id}
                    type="range"
                    min={param.min}
                    max={param.max}
                    step={param.step}
                    value={value}
                    onChange={(event) =>
                      onSettings({
                        [param.key]: Number(event.target.value) * param.scale,
                      })
                    }
                    className="w-full accent-accent"
                  />
                  <span className="text-micro text-muted">
                    {param.hint}
                    {disabled ? " · recurso desligado" : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="flex items-center gap-2 border-t border-track bg-footer px-6 py-3.5">
        <Button onClick={onRestore} className="hover-spin">
          <Icon as={IconRefresh} size="sm" />
          Restaurar tudo
        </Button>
        <Button variant="primary" onClick={onClose} className="ml-auto px-4.5">
          Concluir
        </Button>
      </div>
    </Modal>
  );
}
