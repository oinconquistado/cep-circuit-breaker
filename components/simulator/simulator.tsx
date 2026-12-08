"use client";

import { IconAdjustmentsHorizontal, IconRestore } from "@tabler/icons-react";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { EventLog } from "@/components/simulator/event-log";
import { BURST_SIZE, LookupForm } from "@/components/simulator/lookup-form";
import { ProviderCard } from "@/components/simulator/provider-card";
import { ResultPanel } from "@/components/simulator/result-panel";
import { SettingsPanel } from "@/components/simulator/settings-panel";
import { useCepClient, useNow } from "@/components/simulator/use-cep-client";
import { Card } from "@/components/ui";
import type { CepClient, Strategy } from "@/lib/cep/client";
import type { FaultMode } from "@/lib/http/fetch-json";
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
    label: "Todos fora",
    faults: { opencep: "down", viacep: "http_500", brasilapi: "down" },
  },
];

function applyScenario(client: CepClient, scenario: Scenario) {
  for (const [id, fault] of Object.entries(scenario.faults) as [
    ProviderId,
    FaultMode,
  ][]) {
    client.setFault(id, fault);
  }
}

export function Simulator() {
  const { client, snapshot } = useCepClient();
  const now = useNow(client);
  const [strategy, setStrategy] = useState<Strategy>("failover");
  const [bursting, setBursting] = useState(false);

  const burst = async (cep: string) => {
    setBursting(true);
    try {
      // Sequencial e limitado: a rajada demonstra cota e circuito sem martelar APIs públicas.
      for (let i = 0; i < BURST_SIZE; i++) await client.lookup(cep, strategy);
    } finally {
      setBursting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <LookupForm
          pending={snapshot.pending}
          bursting={bursting}
          strategy={strategy}
          onStrategy={setStrategy}
          onLookup={(cep) => void client.lookup(cep, strategy)}
          onBurst={(cep) => void burst(cep)}
        />
      </Card>

      <Card
        title="Cenários de falha"
        action={
          <button
            type="button"
            onClick={() => client.resetAll()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-sm hover:bg-sunken"
          >
            <Icon as={IconRestore} />
            Restaurar tudo
          </button>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {SCENARIOS.map((scenario) => (
              <button
                key={scenario.label}
                type="button"
                onClick={() => applyScenario(client, scenario)}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm hover:border-warn hover:bg-warn-soft"
              >
                {scenario.label}
              </button>
            ))}
          </div>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
              <Icon as={IconAdjustmentsHorizontal} />
              Ajustar circuit breaker, timeout e cota
            </summary>
            <div className="pt-4">
              <SettingsPanel
                settings={snapshot.settings}
                onChange={(patch) => client.updateSettings(patch)}
              />
            </div>
          </details>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {snapshot.providers.map((provider) => (
          <ProviderCard
            key={provider.id}
            state={provider}
            now={now}
            onFault={(fault) => client.setFault(provider.id, fault)}
            onTrip={() => client.tripCircuit(provider.id)}
            onReset={() => client.resetProvider(provider.id)}
          />
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <ResultPanel
            key={snapshot.lastResult?.id}
            result={snapshot.lastResult}
          />
        </div>
        <EventLog events={snapshot.log} />
      </div>
    </div>
  );
}
