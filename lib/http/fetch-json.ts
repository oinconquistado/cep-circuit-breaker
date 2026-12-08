/**
 * O único ponto de saída para a rede. Toda chamada a provedor passa por aqui, então a
 * diferença entre "o servidor respondeu com erro" e "o servidor nunca foi alcançado"
 * é decidida uma vez só.
 *
 * - Uma resposta (mesmo 500) prova que o servidor respondeu: volta como HttpResponse.
 * - Sem resposta vira TransportError: timeout, unreachable ou aborted.
 * - Cancelamento feito pelo próprio app (AbortError) não é falha do serviço.
 *
 * A simulação de falhas (chaos) também mora aqui: uma falha simulada nunca toca a rede.
 */

export const FAULT_MODES = [
  "none",
  "down",
  "slow",
  "http_500",
  "rate_limited",
  "malformed",
  "flaky",
] as const;
export type FaultMode = (typeof FAULT_MODES)[number];

export type HttpResponse = {
  status: number;
  /** JSON já interpretado; undefined quando o corpo não é JSON. */
  body: unknown;
  rawText: string;
  latencyMs: number;
  simulated: boolean;
};

export type TransportErrorCode = "timeout" | "unreachable" | "aborted";

export class TransportError extends Error {
  constructor(
    readonly code: TransportErrorCode,
    readonly latencyMs: number,
    readonly simulated: boolean,
  ) {
    super(code);
    this.name = "TransportError";
  }
}

export type FetchJsonOptions = {
  timeoutMs: number;
  /** Sinal de cancelamento do chamador (ex.: corrida entre provedores). */
  signal?: AbortSignal;
  fault?: FaultMode;
  random?: () => number;
};

export async function fetchJson(
  url: string,
  options: FetchJsonOptions,
): Promise<HttpResponse> {
  const { timeoutMs, signal, fault = "none", random = Math.random } = options;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combined = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);

  const classify = (error: unknown, simulated: boolean): TransportError => {
    if (error instanceof TransportError) return error;
    // Ordem importa: o timeout também aborta o sinal combinado.
    if (timeoutSignal.aborted)
      return new TransportError("timeout", elapsed(), simulated);
    if (signal?.aborted)
      return new TransportError("aborted", elapsed(), simulated);
    return new TransportError("unreachable", elapsed(), simulated);
  };

  const effective: FaultMode =
    fault === "flaky" ? (random() < 0.5 ? "down" : "none") : fault;

  if (effective !== "none" && effective !== "slow") {
    try {
      await sleep(40 + Math.round(random() * 80), combined);
    } catch (error) {
      throw classify(error, true);
    }
    if (effective === "down")
      throw new TransportError("unreachable", elapsed(), true);
    if (effective === "http_500")
      return simulatedResponse(
        500,
        { message: "Internal Server Error" },
        elapsed(),
      );
    if (effective === "rate_limited")
      return simulatedResponse(
        429,
        { message: "Too Many Requests" },
        elapsed(),
      );
    return {
      status: 200,
      body: undefined,
      rawText:
        "<html><body>502 Bad Gateway — upstream sent garbage</body></html>",
      latencyMs: elapsed(),
      simulated: true,
    };
  }

  if (effective === "slow") {
    // Lento = nunca responde dentro do prazo: espera até o timeout disparar, sem tocar a rede.
    try {
      await sleep(timeoutMs + 1_000, combined);
    } catch (error) {
      throw classify(error, true);
    }
    throw new TransportError("timeout", elapsed(), true);
  }

  try {
    // no-store: o cache do navegador falsificaria a latência.
    // Sem headers customizados: evita preflight de CORS.
    const response = await fetch(url, { signal: combined, cache: "no-store" });
    const rawText = await response.text();
    return {
      status: response.status,
      body: safeJson(rawText),
      rawText,
      latencyMs: elapsed(),
      simulated: false,
    };
  } catch (error) {
    throw classify(error, false);
  }
}

function simulatedResponse(
  status: number,
  body: unknown,
  latencyMs: number,
): HttpResponse {
  return {
    status,
    body,
    rawText: JSON.stringify(body),
    latencyMs,
    simulated: true,
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
