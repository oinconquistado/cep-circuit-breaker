export type CircuitState = "closed" | "open" | "half_open";

export type CircuitBreakerOptions = {
  /** Falhas consecutivas que abrem o circuito. */
  failureThreshold: number;
  /** Quanto tempo o circuito fica aberto antes de permitir uma sonda. */
  cooldownMs: number;
};

export type CircuitSnapshot = {
  state: CircuitState;
  consecutiveFailures: number;
  failureThreshold: number;
  /** Momento (epoch ms) em que o circuito aberto passa a aceitar uma sonda. */
  retryAt: number | null;
  probeInFlight: boolean;
};

export type Admission =
  | { allowed: true; probe: boolean }
  | { allowed: false; retryAt: number | null };

/**
 * Circuit breaker clássico com três estados.
 *
 * closed    → chamadas passam; N falhas seguidas abrem o circuito.
 * open      → chamadas são recusadas localmente até o cooldown passar.
 * half_open → exatamente UMA chamada (a sonda) passa; sucesso fecha, falha reabre.
 *
 * O relógio é injetado para testar sem timers reais.
 */
export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failures = 0;
  private openedAt: number | null = null;
  private probeInFlight = false;

  constructor(
    private options: CircuitBreakerOptions,
    private now: () => number = Date.now,
  ) {}

  configure(options: Partial<CircuitBreakerOptions>) {
    this.options = { ...this.options, ...options };
  }

  /** Lê o estado atual, promovendo open → half_open quando o cooldown já passou. */
  snapshot(): CircuitSnapshot {
    this.refresh();
    return {
      state: this.state,
      consecutiveFailures: this.failures,
      failureThreshold: this.options.failureThreshold,
      retryAt:
        this.state === "open" && this.openedAt !== null
          ? this.openedAt + this.options.cooldownMs
          : null,
      probeInFlight: this.probeInFlight,
    };
  }

  /** Pede passagem. Em half_open só a primeira chamada passa; as outras esperam o resultado da sonda. */
  admit(): Admission {
    this.refresh();
    if (this.state === "closed") return { allowed: true, probe: false };
    if (this.state === "half_open" && !this.probeInFlight) {
      this.probeInFlight = true;
      return { allowed: true, probe: true };
    }
    return { allowed: false, retryAt: this.snapshot().retryAt };
  }

  onSuccess() {
    this.state = "closed";
    this.failures = 0;
    this.openedAt = null;
    this.probeInFlight = false;
  }

  onFailure() {
    this.failures += 1;
    if (
      this.state === "half_open" ||
      this.failures >= this.options.failureThreshold
    ) {
      this.trip();
    }
  }

  /** Chamada liberada que terminou sem veredito sobre a saúde (cancelada, ou resposta de domínio em sonda). */
  release() {
    this.probeInFlight = false;
  }

  reset() {
    this.onSuccess();
  }

  /** Abre o circuito à força (útil para demonstrar). */
  trip() {
    this.state = "open";
    this.openedAt = this.now();
    this.probeInFlight = false;
  }

  private refresh() {
    if (
      this.state === "open" &&
      this.openedAt !== null &&
      this.now() - this.openedAt >= this.options.cooldownMs
    ) {
      this.state = "half_open";
      this.probeInFlight = false;
    }
  }
}
