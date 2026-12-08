import {
  type ParseOutcome,
  PROVIDERS,
  type Provider,
} from "@/lib/cep/providers";
import { ERROR_CATALOG, type ErrorCode } from "@/lib/errors/catalog";
import {
  type FaultMode,
  fetchJson,
  type HttpResponse,
  TransportError,
} from "@/lib/http/fetch-json";
import {
  CircuitBreaker,
  type CircuitSnapshot,
} from "@/lib/resilience/circuit-breaker";
import { type LatencySnapshot, LatencyTracker } from "@/lib/resilience/latency";
import {
  type RateLimiterSnapshot,
  SlidingWindowLimiter,
} from "@/lib/resilience/rate-limiter";
import type { Address, ProviderId } from "@/lib/validation/cep";

export const STRATEGIES = [
  "failover",
  "round_robin",
  "fastest",
  "race",
  "compare",
] as const;
export type Strategy = (typeof STRATEGIES)[number];

export type Settings = {
  failureThreshold: number;
  cooldownMs: number;
  timeoutMs: number;
  quotaPerMinute: number;
  slowDelayMs: number;
};

export const DEFAULT_SETTINGS: Settings = {
  failureThreshold: 3,
  cooldownMs: 15_000,
  timeoutMs: 3_000,
  quotaPerMinute: 8,
  slowDelayMs: 4_000,
};

export type AttemptOutcome =
  | "found"
  | Exclude<ErrorCode, "invalid_cep" | "all_providers_unavailable">;

export type Attempt = {
  provider: ProviderId;
  outcome: AttemptOutcome;
  /** null quando o provedor foi pulado sem tocar a rede. */
  latencyMs: number | null;
  status: number | null;
  simulated: boolean;
  /** Esta chamada foi a sonda de um circuito meio-aberto. */
  probe: boolean;
  rawText: string | null;
  address: Address | null;
  detail: string | null;
};

export type LookupResult = {
  id: string;
  cep: string;
  strategy: Strategy;
  startedAt: string;
  totalMs: number;
  status: "found" | "not_found" | "failed";
  address: Address | null;
  servedBy: ProviderId | null;
  errorCode: ErrorCode | null;
  attempts: Attempt[];
};

export type LogLevel = "info" | "success" | "warn" | "error";

export type LogEvent = {
  id: string;
  at: string;
  level: LogLevel;
  provider: ProviderId | null;
  text: string;
  simulated: boolean;
};

export type ProviderState = {
  id: ProviderId;
  name: string;
  circuit: CircuitSnapshot;
  quota: RateLimiterSnapshot;
  latency: LatencySnapshot;
  fault: FaultMode;
};

export type ClientSnapshot = {
  settings: Settings;
  providers: ProviderState[];
  lastResult: LookupResult | null;
  history: LookupResult[];
  log: LogEvent[];
  pending: boolean;
};

type Deps = {
  fetchJson?: typeof fetchJson;
  now?: () => number;
  random?: () => number;
  providers?: readonly Provider[];
};

type Runtime = {
  provider: Provider;
  breaker: CircuitBreaker;
  limiter: SlidingWindowLimiter;
  latency: LatencyTracker;
  fault: FaultMode;
};

const MAX_LOG = 80;
const MAX_HISTORY = 12;
const RAW_PREVIEW = 4_000;
const QUOTA_WINDOW_MS = 60_000;

/**
 * Orquestra os provedores: escolhe a ordem (estratégia), respeita circuito e cota,
 * normaliza a resposta e registra tudo. Sem React: a UI assina via subscribe/getSnapshot.
 */
export class CepClient {
  private settings: Settings = { ...DEFAULT_SETTINGS };
  private runtimes: Runtime[];
  private roundRobin = 0;
  private seq = 0;
  private log: LogEvent[] = [];
  private history: LookupResult[] = [];
  private inFlight = new Map<string, Promise<LookupResult>>();
  private listeners = new Set<() => void>();
  private cached: ClientSnapshot | null = null;
  private readonly fetchJson: typeof fetchJson;
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(deps: Deps = {}) {
    this.fetchJson = deps.fetchJson ?? fetchJson;
    this.now = deps.now ?? Date.now;
    this.random = deps.random ?? Math.random;
    this.runtimes = (deps.providers ?? PROVIDERS).map((provider) => ({
      provider,
      breaker: new CircuitBreaker(
        {
          failureThreshold: this.settings.failureThreshold,
          cooldownMs: this.settings.cooldownMs,
        },
        this.now,
      ),
      limiter: new SlidingWindowLimiter(
        this.settings.quotaPerMinute,
        QUOTA_WINDOW_MS,
        this.now,
      ),
      latency: new LatencyTracker(),
      fault: "none",
    }));
  }

  // ---------- assinatura (useSyncExternalStore) ----------

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ClientSnapshot => {
    if (!this.cached) {
      this.cached = {
        settings: { ...this.settings },
        providers: this.runtimes.map((r) => ({
          id: r.provider.id,
          name: r.provider.name,
          circuit: r.breaker.snapshot(),
          quota: r.limiter.snapshot(),
          latency: r.latency.snapshot(),
          fault: r.fault,
        })),
        lastResult: this.history[0] ?? null,
        history: [...this.history],
        log: [...this.log],
        pending: this.inFlight.size > 0,
      };
    }
    return this.cached;
  };

  /** Relógio da tela: o circuito sai de "aberto" sozinho quando o cooldown passa. */
  tick() {
    const before = this.cached;
    if (!before) return;
    const changed = this.runtimes.some((r, i) => {
      const prev = before.providers[i];
      const circuit = r.breaker.snapshot();
      const quota = r.limiter.snapshot();
      return (
        circuit.state !== prev.circuit.state || quota.used !== prev.quota.used
      );
    });
    if (changed) {
      for (const r of this.runtimes) {
        const prev = before.providers.find((p) => p.id === r.provider.id);
        const state = r.breaker.snapshot().state;
        if (prev?.circuit.state === "open" && state === "half_open") {
          this.push(
            "info",
            r.provider.id,
            "Cooldown acabou: circuito meio-aberto, a próxima chamada será a sonda.",
          );
        }
      }
      this.emit();
    }
  }

  // ---------- controles ----------

  updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    for (const r of this.runtimes) {
      r.breaker.configure({
        failureThreshold: this.settings.failureThreshold,
        cooldownMs: this.settings.cooldownMs,
      });
      r.limiter.configure(this.settings.quotaPerMinute);
    }
    this.emit();
  }

  setFault(id: ProviderId, fault: FaultMode) {
    const r = this.runtime(id);
    r.fault = fault;
    this.push(
      fault === "none" ? "info" : "warn",
      id,
      fault === "none"
        ? "Simulação desligada: chamadas voltam à API real."
        : `Simulação ligada: ${fault}.`,
      fault !== "none",
    );
    this.emit();
  }

  tripCircuit(id: ProviderId) {
    this.runtime(id).breaker.trip();
    this.push("warn", id, "Circuito aberto manualmente.");
    this.emit();
  }

  resetProvider(id: ProviderId) {
    const r = this.runtime(id);
    r.breaker.reset();
    r.limiter.reset();
    r.latency.reset();
    this.push(
      "info",
      id,
      "Provedor reiniciado: circuito fechado, cota e métricas zeradas.",
    );
    this.emit();
  }

  resetAll() {
    for (const r of this.runtimes) {
      r.breaker.reset();
      r.limiter.reset();
      r.latency.reset();
      r.fault = "none";
    }
    this.history = [];
    this.log = [];
    this.roundRobin = 0;
    this.emit();
  }

  // ---------- busca ----------

  /** Duas buscas iguais ao mesmo tempo viram uma requisição só. */
  lookup(cep: string, strategy: Strategy): Promise<LookupResult> {
    const key = `${strategy}:${cep}`;
    const existing = this.inFlight.get(key);
    if (existing) return existing;
    const promise = this.run(cep, strategy).finally(() => {
      this.inFlight.delete(key);
      this.emit();
    });
    this.inFlight.set(key, promise);
    this.emit();
    return promise;
  }

  private async run(cep: string, strategy: Strategy): Promise<LookupResult> {
    const started = this.now();
    const startedPerf = performance.now();
    this.push("info", null, `Busca ${cep} com estratégia "${strategy}".`);

    const attempts =
      strategy === "race" || strategy === "compare"
        ? await this.runParallel(cep, strategy)
        : await this.runSequential(cep, this.order(strategy));

    const winner =
      strategy === "compare"
        ? attempts
            .filter((a) => a.outcome === "found")
            .sort(
              (a, b) => (a.latencyMs ?? Infinity) - (b.latencyMs ?? Infinity),
            )[0]
        : attempts.find((a) => a.outcome === "found");
    const anyNotFound = attempts.some((a) => a.outcome === "not_found");

    const result: LookupResult = {
      id: this.nextId(),
      cep,
      strategy,
      startedAt: new Date(started).toISOString(),
      totalMs: Math.round(performance.now() - startedPerf),
      status: winner ? "found" : anyNotFound ? "not_found" : "failed",
      address: winner?.address ?? null,
      servedBy: winner?.provider ?? null,
      errorCode: winner
        ? null
        : anyNotFound
          ? "not_found"
          : "all_providers_unavailable",
      attempts,
    };

    if (result.status === "found") {
      this.push(
        "success",
        result.servedBy,
        `Respondido por ${this.name(result.servedBy)} em ${result.totalMs} ms.`,
      );
    } else if (result.status === "not_found") {
      this.push(
        "info",
        null,
        "Nenhum provedor encontrou o CEP (resposta de domínio, não é falha).",
      );
    } else {
      this.push(
        "error",
        null,
        "Todos os provedores indisponíveis: o usuário vê a mensagem de fallback.",
      );
    }

    this.history = [result, ...this.history].slice(0, MAX_HISTORY);
    return result;
  }

  /** A ordem em que os provedores são tentados, segundo a estratégia. */
  order(strategy: Strategy): Runtime[] {
    if (strategy === "round_robin") {
      const start = this.roundRobin % this.runtimes.length;
      this.roundRobin += 1;
      return [...this.runtimes.slice(start), ...this.runtimes.slice(0, start)];
    }
    if (strategy === "fastest") {
      // Quem ainda não tem medida vai primeiro (exploração); depois, menor média móvel.
      return [...this.runtimes].sort((a, b) => {
        const la = a.latency.snapshot().ewma ?? -1;
        const lb = b.latency.snapshot().ewma ?? -1;
        return la - lb;
      });
    }
    return [...this.runtimes];
  }

  private async runSequential(
    cep: string,
    order: Runtime[],
  ): Promise<Attempt[]> {
    const attempts: Attempt[] = [];
    for (const runtime of order) {
      const attempt = await this.attempt(runtime, cep);
      attempts.push(attempt);
      this.emit();
      // "Não encontrado" não para a busca: as bases divergem (ex.: 99999-999), então confirmamos no próximo.
      if (attempt.outcome === "found") break;
    }
    return attempts;
  }

  private async runParallel(
    cep: string,
    strategy: "race" | "compare",
  ): Promise<Attempt[]> {
    const race = new AbortController();
    const tasks = this.runtimes.map(async (runtime) => {
      const attempt = await this.attempt(runtime, cep, race.signal);
      // Corrida: o primeiro que encontra cancela os outros. Comparação: espera todos.
      if (strategy === "race" && attempt.outcome === "found") race.abort();
      this.emit();
      return attempt;
    });
    return Promise.all(tasks);
  }

  private async attempt(
    runtime: Runtime,
    cep: string,
    signal?: AbortSignal,
  ): Promise<Attempt> {
    const { provider, breaker, limiter, latency } = runtime;
    const base = {
      provider: provider.id,
      status: null,
      simulated: false,
      probe: false,
      rawText: null,
      address: null,
      detail: null,
    };

    if (limiter.snapshot().remaining === 0) {
      this.push(
        "warn",
        provider.id,
        "Cota local esgotada: pulado sem chamar a rede.",
      );
      return { ...base, outcome: "quota_exhausted", latencyMs: null };
    }
    const admission = breaker.admit();
    if (!admission.allowed) {
      this.push(
        "warn",
        provider.id,
        "Circuito aberto: chamada recusada localmente (fail fast).",
      );
      return { ...base, outcome: "circuit_open", latencyMs: null };
    }
    limiter.tryAcquire();
    if (admission.probe)
      this.push(
        "info",
        provider.id,
        "Enviando a sonda do circuito meio-aberto.",
      );

    let response: HttpResponse;
    try {
      response = await this.fetchJson(provider.url(cep), {
        timeoutMs: this.settings.timeoutMs,
        signal,
        fault: runtime.fault,
        slowDelayMs: this.settings.slowDelayMs,
        random: this.random,
      });
    } catch (error) {
      const transport =
        error instanceof TransportError
          ? error
          : new TransportError("unreachable", 0, runtime.fault !== "none");
      if (transport.code === "aborted") {
        breaker.release();
        this.push(
          "info",
          provider.id,
          "Cancelado: outro provedor venceu a corrida.",
          transport.simulated,
        );
      } else {
        this.recordFailure(
          runtime,
          transport.code,
          transport.latencyMs,
          transport.simulated,
          admission.probe,
        );
      }
      return {
        ...base,
        outcome: transport.code,
        latencyMs: transport.latencyMs,
        simulated: transport.simulated,
        probe: admission.probe,
      };
    }

    const parsed: ParseOutcome = provider.parse(response);
    const attempt: Attempt = {
      ...base,
      outcome: parsed.kind,
      latencyMs: response.latencyMs,
      status: response.status,
      simulated: response.simulated,
      probe: admission.probe,
      rawText: response.rawText.slice(0, RAW_PREVIEW),
      address: parsed.kind === "found" ? parsed.address : null,
      detail: parsed.kind === "malformed_response" ? parsed.issue : null,
    };

    if (parsed.kind === "found" || parsed.kind === "not_found") {
      // O servidor respondeu de forma válida: está saudável, mesmo que o CEP não exista.
      breaker.onSuccess();
      latency.record(response.latencyMs, true);
      this.push(
        parsed.kind === "found" ? "success" : "info",
        provider.id,
        parsed.kind === "found"
          ? `${response.status} em ${response.latencyMs} ms${admission.probe ? " — sonda OK, circuito fechado" : ""}.`
          : `${response.status}: CEP não encontrado nesta base (${response.latencyMs} ms).`,
        response.simulated,
      );
    } else {
      this.recordFailure(
        runtime,
        parsed.kind,
        response.latencyMs,
        response.simulated,
        admission.probe,
      );
    }
    return attempt;
  }

  private recordFailure(
    runtime: Runtime,
    code: ErrorCode,
    latencyMs: number,
    simulated: boolean,
    probe: boolean,
  ) {
    const { breaker, latency, provider } = runtime;
    const wasOpen = breaker.snapshot().state;
    if (ERROR_CATALOG[code].tripsBreaker) breaker.onFailure();
    latency.record(latencyMs, false);
    const after = breaker.snapshot();
    this.push(
      "error",
      provider.id,
      `${code} (${latencyMs} ms) — ${ERROR_CATALOG[code].tech}`,
      simulated,
    );
    if (after.state === "open" && wasOpen !== "open") {
      this.push(
        "error",
        provider.id,
        probe
          ? "Sonda falhou: circuito reaberto."
          : `${after.consecutiveFailures} falhas seguidas: circuito ABERTO por ${Math.round(this.settings.cooldownMs / 1000)} s.`,
        simulated,
      );
    }
  }

  // ---------- utilitários ----------

  private runtime(id: ProviderId): Runtime {
    const found = this.runtimes.find((r) => r.provider.id === id);
    if (!found) throw new Error(`unknown provider ${id}`);
    return found;
  }

  private name(id: ProviderId | null) {
    return id ? this.runtime(id).provider.name : "";
  }

  private nextId() {
    this.seq += 1;
    return `${this.now().toString(36)}-${this.seq}`;
  }

  private push(
    level: LogLevel,
    provider: ProviderId | null,
    text: string,
    simulated = false,
  ) {
    this.log = [
      {
        id: this.nextId(),
        at: new Date(this.now()).toISOString(),
        level,
        provider,
        text,
        simulated,
      },
      ...this.log,
    ].slice(0, MAX_LOG);
  }

  private emit() {
    this.cached = null;
    for (const listener of this.listeners) listener();
  }
}
