import type { AttemptOutcome, Feature, Strategy } from "@/lib/cep/client";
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

export const FEATURE_LABELS: Record<
  Feature,
  { name: string; on: string; off: string }
> = {
  circuitBreaker: {
    name: "Circuit breaker",
    on: "Depois de falhas seguidas, para de chamar o provedor e falha na hora.",
    off: "Cada busca insiste no provedor quebrado e paga a falha de novo.",
  },
  localQuota: {
    name: "Cota local",
    on: "Conta nossas chamadas e pula o provedor antes de estourar o limite dele.",
    off: "Chamamos sem contar: quem decide é o servidor, com 429.",
  },
  failover: {
    name: "Failover",
    on: "Se um provedor falha, tenta o próximo da lista.",
    off: "A busca para no primeiro provedor; se ele falhar, o usuário vê erro.",
  },
  timeout: {
    name: "Timeout",
    on: "Desiste da chamada depois do tempo limite configurado.",
    off: "Espera até o teto do navegador (30 s) num provedor lento.",
  },
  serverLimit: {
    name: "Limite do servidor (simulado)",
    on: "Cada API aceita N chamadas por minuto; acima disso devolve 429, sem tocar a rede.",
    off: "As APIs aceitam tudo (os limites reais delas ainda existem).",
  },
};
