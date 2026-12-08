import type { FaultMode } from "@/lib/http/fetch-json";
import type { ProviderId } from "@/lib/validation/cep";

export type Scenario = {
  id: string;
  label: string;
  faults: Record<ProviderId, FaultMode>;
};

/** Cenários prontos: aplicam um modo de falha em cada provedor de uma vez. */
export const SCENARIOS: Scenario[] = [
  {
    id: "none",
    label: "Nenhum",
    faults: { opencep: "none", viacep: "none", brasilapi: "none" },
  },
  {
    id: "opencep-down",
    label: "OpenCEP fora do ar",
    faults: { opencep: "down", viacep: "none", brasilapi: "none" },
  },
  {
    id: "viacep-slow",
    label: "ViaCEP lento",
    faults: { opencep: "none", viacep: "slow", brasilapi: "none" },
  },
  {
    id: "brasilapi-429",
    label: "BrasilAPI com 429",
    faults: { opencep: "none", viacep: "none", brasilapi: "rate_limited" },
  },
  {
    id: "corrupt",
    label: "Resposta corrompida",
    faults: { opencep: "malformed", viacep: "none", brasilapi: "none" },
  },
  {
    id: "flaky",
    label: "Todos instáveis",
    faults: { opencep: "flaky", viacep: "flaky", brasilapi: "flaky" },
  },
  {
    id: "all-down",
    label: "Todos fora",
    faults: { opencep: "down", viacep: "http_500", brasilapi: "down" },
  },
];

/** Qual cenário as falhas atuais formam; null quando foram combinadas à mão. */
export function currentScenario(
  faults: Record<ProviderId, FaultMode>,
): Scenario | null {
  return (
    SCENARIOS.find((s) =>
      (Object.keys(s.faults) as ProviderId[]).every(
        (id) => s.faults[id] === faults[id],
      ),
    ) ?? null
  );
}
