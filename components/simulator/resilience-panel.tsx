"use client";

import {
  IconAdjustmentsHorizontal,
  IconRestore,
  IconShieldCheck,
  IconShieldOff,
} from "@tabler/icons-react";
import { useId } from "react";
import { Icon } from "@/components/icon";
import { Card, Switch } from "@/components/ui";
import {
  type CepClient,
  FEATURES,
  type Feature,
  type Features,
  type Settings,
} from "@/lib/cep/client";
import type { FaultMode } from "@/lib/http/fetch-json";
import { FEATURE_LABELS } from "@/lib/ui/labels";
import type { ProviderId } from "@/lib/validation/cep";

type Scenario = { label: string; faults: Record<ProviderId, FaultMode> };

const SCENARIOS: Scenario[] = [
  {
    label: "OpenCEP fora do ar",
    faults: { opencep: "down", viacep: "none", brasilapi: "none" },
  },
  {
    label: "ViaCEP lento",
    faults: { opencep: "none", viacep: "slow", brasilapi: "none" },
  },
  {
    label: "BrasilAPI com 429",
    faults: { opencep: "none", viacep: "none", brasilapi: "rate_limited" },
  },
  {
    label: "Resposta corrompida",
    faults: { opencep: "malformed", viacep: "none", brasilapi: "none" },
  },
  {
    label: "Todos instáveis",
    faults: { opencep: "flaky", viacep: "flaky", brasilapi: "flaky" },
  },
  {
    label: "Todos fora",
    faults: { opencep: "down", viacep: "http_500", brasilapi: "down" },
  },
];

type Field = {
  key: keyof Settings;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  /** Converte o valor guardado (ms) para o exibido e de volta. */
  scale: number;
  unit: string;
  feature: Feature | null;
};

const FIELDS: Field[] = [
  {
    key: "failureThreshold",
    label: "Falhas para abrir",
    hint: "falhas seguidas",
    min: 1,
    max: 10,
    step: 1,
    scale: 1,
    unit: "",
    feature: "circuitBreaker",
  },
  {
    key: "cooldownMs",
    label: "Cooldown",
    hint: "aberto antes da sonda",
    min: 3,
    max: 60,
    step: 1,
    scale: 1000,
    unit: "s",
    feature: "circuitBreaker",
  },
  {
    key: "timeoutMs",
    label: "Timeout",
    hint: "por chamada",
    min: 500,
    max: 8000,
    step: 250,
    scale: 1,
    unit: "ms",
    feature: "timeout",
  },
  {
    key: "quotaPerMinute",
    label: "Cota local",
    hint: "chamadas/min por provedor",
    min: 1,
    max: 30,
    step: 1,
    scale: 1,
    unit: "",
    feature: "localQuota",
  },
  {
    key: "serverLimitPerMinute",
    label: "Limite do servidor",
    hint: "chamadas/min antes do 429",
    min: 1,
    max: 30,
    step: 1,
    scale: 1,
    unit: "",
    feature: "serverLimit",
  },
];

export function ResiliencePanel({
  client,
  settings,
  features,
}: {
  client: CepClient;
  settings: Settings;
  features: Features;
}) {
  const allOn = FEATURES.every((f) => features[f]);
  const allOff = FEATURES.every((f) => !features[f]);
  return (
    <Card
      title="Recursos de resiliência"
      action={
        <div className="flex flex-wrap gap-2">
          <PresetButton
            icon={IconShieldCheck}
            label="Proteção completa"
            disabled={allOn}
            onClick={() => client.setAllFeatures(true)}
          />
          <PresetButton
            icon={IconShieldOff}
            label="Sem proteção"
            disabled={allOff}
            onClick={() => client.setAllFeatures(false)}
          />
          <PresetButton
            icon={IconRestore}
            label="Restaurar tudo"
            onClick={() => client.resetAll()}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {FEATURES.map((feature) => (
            <FeatureToggle
              key={feature}
              feature={feature}
              enabled={features[feature]}
              onChange={(enabled) => client.setFeature(feature, enabled)}
            />
          ))}
        </ul>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">
            Cenários de falha (aplicam a simulação nos três provedores)
          </h3>
          <div className="flex flex-wrap gap-2">
            {SCENARIOS.map((scenario) => (
              <button
                key={scenario.label}
                type="button"
                onClick={() => {
                  for (const [id, fault] of Object.entries(scenario.faults)) {
                    client.setFault(id as ProviderId, fault);
                  }
                }}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm hover:border-warn hover:bg-warn-soft"
              >
                {scenario.label}
              </button>
            ))}
          </div>
        </div>

        <details className="group" open>
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
            <Icon as={IconAdjustmentsHorizontal} />
            Parâmetros
          </summary>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-4 sm:grid-cols-3 lg:grid-cols-5">
            {FIELDS.map((field) => (
              <SettingSlider
                key={field.key}
                field={field}
                value={settings[field.key]}
                disabled={field.feature !== null && !features[field.feature]}
                onChange={(patch) => client.updateSettings(patch)}
              />
            ))}
          </div>
        </details>
      </div>
    </Card>
  );
}

function PresetButton({
  icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: typeof IconRestore;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-sm hover:bg-sunken disabled:opacity-40"
    >
      <Icon as={icon} />
      {label}
    </button>
  );
}

function FeatureToggle({
  feature,
  enabled,
  onChange,
}: {
  feature: Feature;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const descId = useId();
  const label = FEATURE_LABELS[feature];
  return (
    <li
      className={`flex flex-col gap-2 rounded-lg border p-3 ${enabled ? "border-line bg-surface" : "border-warn bg-warn-soft"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label.name}</span>
        <Switch
          checked={enabled}
          onChange={onChange}
          label={label.name}
          describedBy={descId}
        />
      </div>
      <p id={descId} className="text-xs text-muted">
        <span className={enabled ? "text-ok" : "text-warn"}>
          {enabled ? "Ligado. " : "Desligado. "}
        </span>
        {enabled ? label.on : label.off}
      </p>
    </li>
  );
}

function SettingSlider({
  field,
  value,
  disabled,
  onChange,
}: {
  field: Field;
  value: number;
  disabled: boolean;
  onChange: (patch: Partial<Settings>) => void;
}) {
  const id = useId();
  const shown = value / field.scale;
  return (
    <div className={`flex flex-col gap-1 ${disabled ? "opacity-40" : ""}`}>
      <label
        htmlFor={id}
        className="flex items-baseline justify-between gap-2 text-xs"
      >
        <span className="font-medium">{field.label}</span>
        <span className="font-mono text-muted">
          {shown}
          {field.unit && ` ${field.unit}`}
        </span>
      </label>
      <input
        id={id}
        type="range"
        min={field.min}
        max={field.max}
        step={field.step}
        value={shown}
        disabled={disabled}
        onChange={(event) =>
          onChange({ [field.key]: Number(event.target.value) * field.scale })
        }
        className="accent-accent"
      />
      <span className="text-xs text-faint">{field.hint}</span>
    </div>
  );
}
