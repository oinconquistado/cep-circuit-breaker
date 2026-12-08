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
  type Admission,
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
  /** Nossa cota, do lado do cliente. */
  quotaPerMinute: number;
  /** O limite que o "servidor" simulado aceita antes de devolver 429. */
  serverLimitPerMinute: number;
};

export const DEFAULT_SETTINGS: Settings = {
  failureThreshold: 3,
  cooldownMs: 15_000,
  timeoutMs: 3_000,
  quotaPerMinute: 6,
  serverLimitPerMinute: 8,
};

export const FEATURES = [
  "circuitBreaker",
  "localQuota",
  "failover",
  "timeout",
  "serverLimit",
] as const;
export type Feature = (typeof FEATURES)[number];
export type Features = Record<Feature, boolean>;

export const DEFAULT_FEATURES: Features = {
  circuitBreaker: true,
  localQuota: true,
  failover: true,
  timeout: true,
  serverLimit: true,
};

/** Sem timeout, a chamada espera até o teto que o próprio navegador aplicaria. */
export const NO_TIMEOUT_CEILING_MS = 30_000;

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

/** Uma linha do console de rede: nasce "pending" e é substituída quando a resposta chega. */
export type RequestEntry = {
  id: string;
  lookupId: string;
  provider: ProviderId;
  url: string;
  startedAt: string;
  startedAtMs: number;
  state: "pending" | "done" | "blocked";
  outcome: AttemptOutcome | null;
  status: number | null;
  latencyMs: number | null;
  bytes: number | null;
  simulated: boolean;
  probe: boolean;
  preview: string | null;
  note: string | null;
};

export type Counters = {
  /** Chamadas que realmente saíram para a API. */
  network: number;
  /** Chamadas respondidas pela simulação, sem tocar a rede. */
  simulated: number;
  ok: number;
  notFound: number;
  failed: number;
  blockedByCircuit: number;
  blockedByQuota: number;
  /** 429 devolvido pelo limite simulado do servidor. */
  serverRejected: number;
};

const ZERO_COUNTERS: Counters = {
  network: 0,
  simulated: 0,
  ok: 0,
  notFound: 0,
  failed: 0,
  blockedByCircuit: 0,
  blockedByQuota: 0,
  serverRejected: 0,
};

export type ProviderState = {
  id: ProviderId;
  name: string;
  circuit: CircuitSnapshot;
  quota: RateLimiterSnapshot;
  serverLimit: RateLimiterSnapshot;
  latency: LatencySnapshot;
  fault: FaultMode;
  counters: Counters;
};

export type TrafficMode = "idle" | "burst" | "continuous";

export type TrafficState = {
  mode: TrafficMode;
  sent: number;
  max: number;
  intervalMs: number;
  cep: string | null;
};

export const BURST_SIZE = 10;
export const CONTINUOUS_MAX = 30;
export const CONTINUOUS_INTERVAL_MS = 1_500;
export const CONTINUOUS_MAX_BACKOFF_MS = 12_000;

export type Totals = {
  lookups: number;
  found: number;
  notFound: number;
  failed: number;
  avgLookupMs: number | null;
};

export type ClientSnapshot = {
  settings: Settings;
  features: Features;
  strategy: Strategy;
  providers: ProviderState[];
  lastResult: LookupResult | null;
  history: LookupResult[];
  log: LogEvent[];
  requests: RequestEntry[];
  traffic: TrafficState;
  totals: Totals;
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
  serverLimiter: SlidingWindowLimiter;
  latency: LatencyTracker;
  fault: FaultMode;
  counters: Counters;
};

const MAX_LOG = 150;
const MAX_REQUESTS = 150;
const MAX_HISTORY = 12;
const RAW_PREVIEW = 4_000;
const WINDOW_MS = 60_000;

const FEATURE_NAMES: Record<Feature, string> = {
  circuitBreaker: "Circuit breaker",
  localQuota: "Cota local",
  failover: "Failover",
  timeout: "Timeout",
  serverLimit: "Limite do servidor (simulado)",
};

/**
 * Orquestra os provedores: escolhe a ordem (estratégia), respeita circuito e cota,
 * normaliza a resposta e registra tudo. Sem React: a UI assina via subscribe/getSnapshot.
 */
export class CepClient {
  private settings: Settings = { ...DEFAULT_SETTINGS };
  private features: Features = { ...DEFAULT_FEATURES };
  private strategy: Strategy = "failover";
  private runtimes: Runtime[];
  private roundRobin = 0;
  private seq = 0;
  private log: LogEvent[] = [];
  private requests: RequestEntry[] = [];
  private history: LookupResult[] = [];
  private totals: Totals = {
    lookups: 0,
    found: 0,
    notFound: 0,
    failed: 0,
    avgLookupMs: null,
  };
  private lookupMsSum = 0;
  private traffic: TrafficState = {
    mode: "idle",
    sent: 0,
    max: 0,
    intervalMs: 0,
    cep: null,
  };
  private trafficToken = 0;
  private wakeTraffic: (() => void) | null = null;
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
        WINDOW_MS,
        this.now,
      ),
      serverLimiter: new SlidingWindowLimiter(
        this.settings.serverLimitPerMinute,
        WINDOW_MS,
        this.now,
      ),
      latency: new LatencyTracker(),
      fault: "none",
      counters: { ...ZERO_COUNTERS },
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
        features: { ...this.features },
        strategy: this.strategy,
        providers: this.runtimes.map((r) => ({
          id: r.provider.id,
          name: r.provider.name,
          circuit: r.breaker.snapshot(),
          quota: r.limiter.snapshot(),
          serverLimit: r.serverLimiter.snapshot(),
          latency: r.latency.snapshot(),
          fault: r.fault,
          counters: { ...r.counters },
        })),
        lastResult: this.history[0] ?? null,
        history: [...this.history],
        log: [...this.log],
        requests: [...this.requests],
        traffic: { ...this.traffic },
        totals: { ...this.totals },
        pending: this.inFlight.size > 0,
      };
    }
    return this.cached;
  };

  /** Relógio da tela: circuito sai de "aberto" sozinho e as janelas de cota deslizam. */
  tick() {
    const before = this.cached;
    if (!before) return;
    let changed = false;
    for (const [i, r] of this.runtimes.entries()) {
      const prev = before.providers[i];
      const state = r.breaker.snapshot().state;
      if (
        state !== prev.circuit.state ||
        r.limiter.snapshot().used !== prev.quota.used ||
        r.serverLimiter.snapshot().used !== prev.serverLimit.used
      ) {
        changed = true;
      }
      if (prev.circuit.state === "open" && state === "half_open") {
        this.push(
          "info",
          r.provider.id,
          "Cooldown acabou: circuito meio-aberto, a próxima chamada será a sonda.",
        );
      }
    }
    if (changed) this.emit();
  }

  // ---------- controles ----------

  setStrategy(strategy: Strategy) {
    this.strategy = strategy;
    this.emit();
  }

  updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    for (const r of this.runtimes) {
      r.breaker.configure({
        failureThreshold: this.settings.failureThreshold,
        cooldownMs: this.settings.cooldownMs,
      });
      r.limiter.configure(this.settings.quotaPerMinute);
      r.serverLimiter.configure(this.settings.serverLimitPerMinute);
    }
    this.emit();
  }

  setFeature(feature: Feature, enabled: boolean) {
    if (this.features[feature] === enabled) return;
    this.features = { ...this.features, [feature]: enabled };
    if (feature === "circuitBreaker") {
      // Ao religar, começa do zero: o histórico de falhas de quando estava desligado não vale.
      for (const r of this.runtimes) r.breaker.reset();
    }
    this.push(
      enabled ? "info" : "warn",
      null,
      `${FEATURE_NAMES[feature]} ${enabled ? "LIGADO" : "DESLIGADO"}.`,
    );
    this.emit();
  }

  setAllFeatures(enabled: boolean) {
    for (const feature of FEATURES) this.setFeature(feature, enabled);
  }

  setFault(id: ProviderId, fault: FaultMode) {
    const r = this.runtime(id);
    if (r.fault === fault) return;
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

  exhaustQuota(id: ProviderId) {
    this.runtime(id).limiter.fill();
    this.push(
      "warn",
      id,
      "Cota local esgotada manualmente: as próximas chamadas serão puladas até a janela liberar.",
      true,
    );
    this.emit();
  }

  exhaustServerLimit(id: ProviderId) {
    this.runtime(id).serverLimiter.fill();
    this.push(
      "warn",
      id,
      "Limite do servidor esgotado manualmente: a próxima chamada que chegar lá recebe 429.",
      true,
    );
    this.emit();
  }

  resetProvider(id: ProviderId) {
    const r = this.runtime(id);
    r.breaker.reset();
    r.limiter.reset();
    r.serverLimiter.reset();
    r.latency.reset();
    r.counters = { ...ZERO_COUNTERS };
    this.push(
      "info",
      id,
      "Provedor reiniciado: circuito fechado, cotas, contadores e métricas zerados.",
    );
    this.emit();
  }

  clearLogs() {
    this.log = [];
    this.requests = [];
    this.emit();
  }

  resetAll() {
    this.stopTraffic();
    for (const r of this.runtimes) {
      r.breaker.reset();
      r.limiter.reset();
      r.serverLimiter.reset();
      r.latency.reset();
      r.fault = "none";
      r.counters = { ...ZERO_COUNTERS };
    }
    this.features = { ...DEFAULT_FEATURES };
    this.history = [];
    this.log = [];
    this.requests = [];
    this.totals = {
      lookups: 0,
      found: 0,
      notFound: 0,
      failed: 0,
      avgLookupMs: null,
    };
    this.lookupMsSum = 0;
    this.roundRobin = 0;
    this.emit();
  }

  // ---------- tráfego automático ----------

  /**
   * Rajada: BURST_SIZE buscas em sequência, sem pausa.
   * Contínuo: uma busca a cada CONTINUOUS_INTERVAL_MS, até CONTINUOUS_MAX, recuando
   * (intervalo dobra) quando a busca falha inteira — não se martela serviço fora do ar.
   */
  async startTraffic(cep: string, mode: Exclude<TrafficMode, "idle">) {
    if (this.traffic.mode !== "idle") return;
    const token = ++this.trafficToken;
    const max = mode === "burst" ? BURST_SIZE : CONTINUOUS_MAX;
    let interval = mode === "burst" ? 0 : CONTINUOUS_INTERVAL_MS;
    this.traffic = { mode, sent: 0, max, intervalMs: interval, cep };
    this.push(
      "info",
      null,
      mode === "burst"
        ? `Rajada iniciada: ${max} buscas seguidas.`
        : `Tráfego contínuo iniciado: 1 busca a cada ${interval / 1000} s, até ${max}.`,
    );
    this.emit();
    try {
      for (let i = 0; i < max && token === this.trafficToken; i++) {
        const result = await this.lookup(cep);
        if (token !== this.trafficToken) break;
        this.traffic = { ...this.traffic, sent: i + 1 };
        if (mode === "continuous") {
          const next =
            result.status === "failed"
              ? Math.min(interval * 2, CONTINUOUS_MAX_BACKOFF_MS)
              : CONTINUOUS_INTERVAL_MS;
          if (next > interval) {
            this.push(
              "warn",
              null,
              `Busca falhou: recuando, próxima em ${next / 1000} s (backoff).`,
            );
          }
          interval = next;
          this.traffic = { ...this.traffic, intervalMs: interval };
        }
        this.emit();
        if (interval > 0 && i < max - 1) await this.pause(interval);
      }
    } finally {
      if (token === this.trafficToken) {
        this.traffic = { ...this.traffic, mode: "idle" };
        this.push("info", null, "Tráfego encerrado.");
        this.emit();
      }
    }
  }

  stopTraffic() {
    if (this.traffic.mode === "idle") return;
    this.trafficToken += 1;
    this.wakeTraffic?.();
    this.traffic = { ...this.traffic, mode: "idle" };
    this.push("info", null, "Tráfego interrompido pelo usuário.");
    this.emit();
  }

  private pause(ms: number) {
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.wakeTraffic = null;
        resolve();
      };
      const timer = setTimeout(done, ms);
      this.wakeTraffic = done;
    });
  }

  // ---------- busca ----------

  /** Duas buscas iguais ao mesmo tempo viram uma requisição só. */
  lookup(
    cep: string,
    strategy: Strategy = this.strategy,
  ): Promise<LookupResult> {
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
    const lookupId = this.nextId();
    this.push("info", null, `Busca ${cep} com estratégia "${strategy}".`);

    const attempts =
      strategy === "race" || strategy === "compare"
        ? await this.runParallel(cep, strategy, lookupId)
        : await this.runSequential(cep, this.order(strategy), lookupId);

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
      id: lookupId,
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
        "Nenhum provedor atendeu: o usuário vê a mensagem de fallback.",
      );
    }

    this.lookupMsSum += result.totalMs;
    const lookups = this.totals.lookups + 1;
    this.totals = {
      lookups,
      found: this.totals.found + (result.status === "found" ? 1 : 0),
      notFound: this.totals.notFound + (result.status === "not_found" ? 1 : 0),
      failed: this.totals.failed + (result.status === "failed" ? 1 : 0),
      avgLookupMs: Math.round(this.lookupMsSum / lookups),
    };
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
    lookupId: string,
  ): Promise<Attempt[]> {
    const attempts: Attempt[] = [];
    for (const runtime of order) {
      const attempt = await this.attempt(runtime, cep, lookupId);
      attempts.push(attempt);
      this.emit();
      // "Não encontrado" não para a busca: as bases divergem (ex.: 99999-999), então confirmamos no próximo.
      if (attempt.outcome === "found") break;
      if (!this.features.failover) {
        if (attempts.length < order.length) {
          this.push(
            "warn",
            null,
            "Failover desligado: a busca para no primeiro provedor, mesmo que ele falhe.",
          );
        }
        break;
      }
    }
    return attempts;
  }

  private async runParallel(
    cep: string,
    strategy: "race" | "compare",
    lookupId: string,
  ): Promise<Attempt[]> {
    const race = new AbortController();
    const tasks = this.runtimes.map(async (runtime) => {
      const attempt = await this.attempt(runtime, cep, lookupId, race.signal);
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
    lookupId: string,
    signal?: AbortSignal,
  ): Promise<Attempt> {
    const { provider, breaker, limiter, latency, counters } = runtime;
    const url = provider.url(cep);
    const base = {
      provider: provider.id,
      status: null,
      simulated: false,
      probe: false,
      rawText: null,
      address: null,
      detail: null,
    };

    if (this.features.localQuota && limiter.snapshot().remaining === 0) {
      counters.blockedByQuota += 1;
      this.addRequest(lookupId, provider.id, url, {
        state: "blocked",
        outcome: "quota_exhausted",
        note: "bloqueado pela cota local",
      });
      this.push(
        "warn",
        provider.id,
        "Cota local esgotada: pulado sem chamar a rede.",
      );
      return { ...base, outcome: "quota_exhausted", latencyMs: null };
    }
    const admission: Admission = this.features.circuitBreaker
      ? breaker.admit()
      : { allowed: true, probe: false };
    if (!admission.allowed) {
      counters.blockedByCircuit += 1;
      this.addRequest(lookupId, provider.id, url, {
        state: "blocked",
        outcome: "circuit_open",
        note: "bloqueado pelo circuito aberto",
      });
      this.push(
        "warn",
        provider.id,
        "Circuito aberto: chamada recusada localmente (fail fast).",
      );
      return { ...base, outcome: "circuit_open", latencyMs: null };
    }
    if (this.features.localQuota) limiter.tryAcquire();
    if (admission.probe)
      this.push(
        "info",
        provider.id,
        "Enviando a sonda do circuito meio-aberto.",
      );

    // O "servidor" só conta a chamada se ela chegaria lá (um serviço fora do ar não conta nada).
    let fault = runtime.fault;
    let serverRejected = false;
    if (this.features.serverLimit && fault !== "down" && fault !== "slow") {
      if (!runtime.serverLimiter.tryAcquire()) {
        fault = "rate_limited";
        serverRejected = true;
      }
    }

    const requestId = this.addRequest(lookupId, provider.id, url, {
      state: "pending",
      probe: admission.probe,
      simulated: fault !== "none",
      note: serverRejected ? "acima do limite do servidor" : null,
    });
    this.emit();

    let response: HttpResponse;
    try {
      response = await this.fetchJson(url, {
        timeoutMs: this.features.timeout
          ? this.settings.timeoutMs
          : NO_TIMEOUT_CEILING_MS,
        signal,
        fault,
        random: this.random,
      });
    } catch (error) {
      const transport =
        error instanceof TransportError
          ? error
          : new TransportError("unreachable", 0, fault !== "none");
      this.countCall(runtime, transport.simulated);
      this.finishRequest(requestId, {
        outcome: transport.code,
        latencyMs: transport.latencyMs,
        simulated: transport.simulated,
        note:
          transport.code === "timeout" && !this.features.timeout
            ? `sem timeout: esperou o teto de ${NO_TIMEOUT_CEILING_MS / 1000} s`
            : null,
      });
      if (transport.code === "aborted") {
        if (this.features.circuitBreaker) breaker.release();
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

    this.countCall(runtime, response.simulated);
    const parsed: ParseOutcome = provider.parse(response);
    if (serverRejected) counters.serverRejected += 1;
    this.finishRequest(requestId, {
      outcome: parsed.kind,
      status: response.status,
      latencyMs: response.latencyMs,
      bytes: response.rawText.length,
      simulated: response.simulated,
      preview: response.rawText.slice(0, RAW_PREVIEW),
      note:
        parsed.kind === "malformed_response"
          ? parsed.issue
          : serverRejected
            ? "429: acima do limite do servidor"
            : null,
    });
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
      if (this.features.circuitBreaker) breaker.onSuccess();
      latency.record(response.latencyMs, true);
      if (parsed.kind === "found") counters.ok += 1;
      else counters.notFound += 1;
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

  private countCall(runtime: Runtime, simulated: boolean) {
    if (simulated) runtime.counters.simulated += 1;
    else runtime.counters.network += 1;
  }

  private recordFailure(
    runtime: Runtime,
    code: ErrorCode,
    latencyMs: number,
    simulated: boolean,
    probe: boolean,
  ) {
    const { breaker, latency, provider, counters } = runtime;
    counters.failed += 1;
    latency.record(latencyMs, false);
    this.push(
      "error",
      provider.id,
      `${code} (${latencyMs} ms) — ${ERROR_CATALOG[code].tech}`,
      simulated,
    );
    if (!this.features.circuitBreaker) {
      this.push(
        "warn",
        provider.id,
        "Circuit breaker desligado: a falha não é contada e o provedor continua recebendo chamadas.",
        simulated,
      );
      return;
    }
    const before = breaker.snapshot().state;
    if (ERROR_CATALOG[code].tripsBreaker) breaker.onFailure();
    const after = breaker.snapshot();
    if (after.state === "open" && before !== "open") {
      this.push(
        "error",
        provider.id,
        probe
          ? "Sonda falhou: circuito reaberto."
          : `${after.consecutiveFailures} falhas seguidas: circuito ABERTO por ${Math.round(this.settings.cooldownMs / 1000)} s.`,
        simulated,
      );
    } else if (after.state === "closed") {
      this.push(
        "info",
        provider.id,
        `Falhas seguidas: ${after.consecutiveFailures}/${after.failureThreshold}.`,
        simulated,
      );
    }
  }

  // ---------- console de rede ----------

  private addRequest(
    lookupId: string,
    provider: ProviderId,
    url: string,
    init: Partial<RequestEntry> & Pick<RequestEntry, "state">,
  ): string {
    const id = this.nextId();
    const at = this.now();
    const entry: RequestEntry = {
      id,
      lookupId,
      provider,
      url,
      startedAt: new Date(at).toISOString(),
      startedAtMs: at,
      outcome: null,
      status: null,
      latencyMs: null,
      bytes: null,
      simulated: false,
      probe: false,
      preview: null,
      note: null,
      ...init,
    };
    this.requests = [entry, ...this.requests].slice(0, MAX_REQUESTS);
    return id;
  }

  private finishRequest(id: string, patch: Partial<RequestEntry>) {
    this.requests = this.requests.map((r) =>
      r.id === id ? { ...r, ...patch, state: "done" } : r,
    );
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
