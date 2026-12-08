export type RateLimiterSnapshot = {
  limit: number;
  windowMs: number;
  used: number;
  remaining: number;
  /** Quando a requisição mais antiga da janela expira (epoch ms). */
  resetAt: number | null;
};

/**
 * Janela deslizante: no máximo `limit` requisições a cada `windowMs`.
 * Serve para ficar abaixo do limite do provedor em vez de descobrir o limite tomando 429.
 */
export class SlidingWindowLimiter {
  private hits: number[] = [];

  constructor(
    private limit: number,
    private windowMs: number,
    private now: () => number = Date.now,
  ) {}

  configure(limit: number, windowMs = this.windowMs) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  tryAcquire(): boolean {
    this.prune();
    if (this.hits.length >= this.limit) return false;
    this.hits.push(this.now());
    return true;
  }

  snapshot(): RateLimiterSnapshot {
    this.prune();
    const used = this.hits.length;
    return {
      limit: this.limit,
      windowMs: this.windowMs,
      used,
      remaining: Math.max(0, this.limit - used),
      resetAt: used > 0 ? this.hits[0] + this.windowMs : null,
    };
  }

  reset() {
    this.hits = [];
  }

  /** Ocupa todas as vagas da janela de uma vez (para demonstrar a cota esgotada sem tocar a rede). */
  fill() {
    this.prune();
    const now = this.now();
    while (this.hits.length < this.limit) this.hits.push(now);
  }

  private prune() {
    // Sem requisições na janela não há o que expirar: não lê o relógio (render no servidor fica estável).
    if (this.hits.length === 0) return;
    const cutoff = this.now() - this.windowMs;
    while (this.hits.length > 0 && this.hits[0] <= cutoff) this.hits.shift();
  }
}
