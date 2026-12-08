/**
 * Códigos (em inglês, usados em logs e ramos de código) e frases para o usuário (pt-BR).
 * Nenhuma tela renderiza error.message: a frase sai daqui, pelo código.
 */
export const ERROR_CODES = [
  "invalid_cep",
  "not_found",
  "timeout",
  "unreachable",
  "http_error",
  "rate_limited",
  "malformed_response",
  "circuit_open",
  "quota_exhausted",
  "aborted",
  "all_providers_unavailable",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

type CatalogEntry = {
  /** Frase curta, para quem está usando o app. */
  user: string;
  /** O que isso significa para quem opera o sistema. */
  tech: string;
  /** Conta como falha para o circuit breaker? */
  tripsBreaker: boolean;
};

export const ERROR_CATALOG: Record<ErrorCode, CatalogEntry> = {
  invalid_cep: {
    user: "Digite um CEP com 8 números.",
    tech: "Validação local recusou a entrada; nenhuma requisição foi feita.",
    tripsBreaker: false,
  },
  not_found: {
    user: "Não encontramos esse CEP. Confira os números.",
    tech: "O provedor respondeu e disse que o CEP não existe. É uma resposta de domínio, não uma falha.",
    tripsBreaker: false,
  },
  timeout: {
    user: "O serviço demorou demais para responder. Tentamos outro.",
    tech: "A requisição passou do tempo limite (AbortSignal.timeout).",
    tripsBreaker: true,
  },
  unreachable: {
    user: "Não conseguimos falar com o serviço. Tentamos outro.",
    tech: "Falha de transporte: DNS, conexão recusada, CORS ou rede caída (TypeError no fetch).",
    tripsBreaker: true,
  },
  http_error: {
    user: "O serviço está com problemas agora. Tentamos outro.",
    tech: "O servidor respondeu com 5xx. Ele está no ar, mas não conseguiu atender.",
    tripsBreaker: true,
  },
  rate_limited: {
    user: "O serviço pediu uma pausa. Tentamos outro.",
    tech: "HTTP 429: o provedor limitou nossas requisições.",
    tripsBreaker: true,
  },
  malformed_response: {
    user: "Recebemos uma resposta que não entendemos. Tentamos outro serviço.",
    tech: "A resposta não passou no schema do provedor (JSON inválido ou campos faltando).",
    tripsBreaker: true,
  },
  circuit_open: {
    user: "Esse serviço está em pausa depois de falhas seguidas.",
    tech: "Circuito aberto: a chamada foi recusada localmente, sem tocar a rede.",
    tripsBreaker: false,
  },
  quota_exhausted: {
    user: "Usamos toda a cota desse serviço por enquanto.",
    tech: "Cota local da janela atingida: pulamos o provedor para não tomar 429.",
    tripsBreaker: false,
  },
  aborted: {
    user: "Busca cancelada.",
    tech: "Cancelada pelo próprio app (outro provedor venceu a corrida). Não é falha do serviço.",
    tripsBreaker: false,
  },
  all_providers_unavailable: {
    user: "Nenhum serviço de CEP está disponível agora. Tente de novo em alguns segundos.",
    tech: "Todos os provedores falharam, estão com circuito aberto ou sem cota.",
    tripsBreaker: false,
  },
};

const GENERIC = "Algo deu errado. Tente de novo.";

export function userMessage(code: string): string {
  return (
    (ERROR_CATALOG as Record<string, CatalogEntry | undefined>)[code]?.user ??
    GENERIC
  );
}
