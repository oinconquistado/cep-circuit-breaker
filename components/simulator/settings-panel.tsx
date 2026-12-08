"use client";

import { useId } from "react";
import type { Settings } from "@/lib/cep/client";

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
};

const FIELDS: Field[] = [
  {
    key: "failureThreshold",
    label: "Falhas para abrir",
    hint: "seguidas",
    min: 1,
    max: 10,
    step: 1,
    scale: 1,
    unit: "",
  },
  {
    key: "cooldownMs",
    label: "Cooldown do circuito",
    hint: "antes da sonda",
    min: 3,
    max: 60,
    step: 1,
    scale: 1000,
    unit: "s",
  },
  {
    key: "timeoutMs",
    label: "Timeout por chamada",
    hint: "AbortSignal.timeout",
    min: 500,
    max: 8000,
    step: 250,
    scale: 1,
    unit: "ms",
  },
  {
    key: "quotaPerMinute",
    label: "Cota por provedor",
    hint: "requisições/min",
    min: 1,
    max: 30,
    step: 1,
    scale: 1,
    unit: "",
  },
];

export function SettingsPanel({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {FIELDS.map((field) => (
        <SettingSlider
          key={field.key}
          field={field}
          value={settings[field.key]}
          onChange={onChange}
        />
      ))}
    </div>
  );
}

function SettingSlider({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: number;
  onChange: (patch: Partial<Settings>) => void;
}) {
  const id = useId();
  const shown = value / field.scale;
  return (
    <div className="flex flex-col gap-1">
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
        onChange={(event) =>
          onChange({ [field.key]: Number(event.target.value) * field.scale })
        }
        className="accent-accent"
      />
      <span className="text-xs text-faint">{field.hint}</span>
    </div>
  );
}
