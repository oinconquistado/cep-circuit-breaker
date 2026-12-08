import type { AttemptOutcome, Strategy } from "@/lib/cep/client";
import type { FaultMode } from "@/lib/http/fetch-json";
import type { CircuitState } from "@/lib/resilience/circuit-breaker";

export const STRATEGY_LABELS: Record<
  Strategy,
  { name: string; description: string }
> = {
  failover: {
    name: "Failover",
    description:
      "Ordem fixa de prioridade. Só passa para o próximo quando o atual falha.",
  },
  round_robin: {
    name: "Round-robin",
    description:
      "Cada busca começa por um provedor diferente, espalhando o consumo de cota.",
  },
  fastest: {
    name: "Mais rápido",
    description:
      "Ordena pela média móvel de latência (EWMA). Quem ainda não foi medido vai primeiro.",
  },
  race: {
    name: "Corrida",
    description:
      "Dispara nos três ao mesmo tempo; o primeiro que responde vence e os outros são cancelados.",
  },
  compare: {
    name: "Comparar",
    description:
      "Dispara nos três e espera todos, para comparar latência e o parse de cada resposta.",
  },
};

export const FAULT_LABELS: Record<FaultMode, string> = {
  none: "Saudável (API real)",
  down: "Fora do ar",
  slow: "Lento (estoura o timeout)",
  http_500: "Erro 500",
  rate_limited: "Limite 429",
  malformed: "Resposta corrompida",
  flaky: "Instável (50% de falha)",
};

export const OUTCOME_LABELS: Record<AttemptOutcome, string> = {
  found: "Encontrado",
  not_found: "Não encontrado",
  timeout: "Timeout",
  unreachable: "Inalcançável",
  http_error: "Erro 5xx",
  rate_limited: "Limitado (429)",
  malformed_response: "Resposta inválida",
  circuit_open: "Pulado: circuito aberto",
  quota_exhausted: "Pulado: sem cota",
  aborted: "Cancelado",
};

export const CIRCUIT_LABELS: Record<CircuitState, string> = {
  closed: "Fechado",
  open: "Aberto",
  half_open: "Meio-aberto",
};
