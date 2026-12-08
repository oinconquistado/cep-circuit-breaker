"use client";

import { LiveConsole } from "@/components/simulator/live-console";
import { LookupForm } from "@/components/simulator/lookup-form";
import { ProviderCard } from "@/components/simulator/provider-card";
import { ResiliencePanel } from "@/components/simulator/resilience-panel";
import { ResultPanel } from "@/components/simulator/result-panel";
import { StatsBar } from "@/components/simulator/stats-bar";
import { useCepClient, useNow } from "@/components/simulator/use-cep-client";
import { Card } from "@/components/ui";

export function Simulator() {
  const { client, snapshot } = useCepClient();
  const now = useNow(client);
  const inFlight = snapshot.requests.filter(
    (r) => r.state === "pending",
  ).length;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <LookupForm
          pending={snapshot.pending}
          traffic={snapshot.traffic}
          strategy={snapshot.strategy}
          onStrategy={(strategy) => client.setStrategy(strategy)}
          onLookup={(cep) => void client.lookup(cep)}
          onBurst={(cep) => void client.startTraffic(cep, "burst")}
          onContinuous={(cep) => void client.startTraffic(cep, "continuous")}
          onStop={() => client.stopTraffic()}
        />
      </Card>

      <ResiliencePanel
        client={client}
        settings={snapshot.settings}
        features={snapshot.features}
      />

      <StatsBar
        totals={snapshot.totals}
        providers={snapshot.providers}
        inFlight={inFlight}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {snapshot.providers.map((provider) => (
          <ProviderCard
            key={provider.id}
            state={provider}
            features={snapshot.features}
            now={now}
            onFault={(fault) => client.setFault(provider.id, fault)}
            onTrip={() => client.tripCircuit(provider.id)}
            onReset={() => client.resetProvider(provider.id)}
            onExhaustQuota={() => client.exhaustQuota(provider.id)}
            onExhaustServer={() => client.exhaustServerLimit(provider.id)}
          />
        ))}
      </div>

      <LiveConsole
        requests={snapshot.requests}
        events={snapshot.log}
        now={now}
        onClear={() => client.clearLogs()}
      />

      <ResultPanel key={snapshot.lastResult?.id} result={snapshot.lastResult} />
    </div>
  );
}
