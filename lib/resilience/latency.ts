export type LatencySnapshot = {
  samples: number[];
  last: number | null;
  /** Média móvel exponencial: pesa mais as respostas recentes. */
  ewma: number | null;
  p50: number | null;
  p95: number | null;
  successRate: number | null;
  total: number;
};

const MAX_SAMPLES = 30;
const ALPHA = 0.3;

/** Guarda latências de respostas bem-sucedidas e a taxa de sucesso por provedor. */
export class LatencyTracker {
  private samples: number[] = [];
  private ewma: number | null = null;
  private successes = 0;
  private total = 0;

  record(latencyMs: number, ok: boolean) {
    this.total += 1;
    if (!ok) return;
    this.successes += 1;
    this.samples.push(latencyMs);
    if (this.samples.length > MAX_SAMPLES) this.samples.shift();
    this.ewma =
      this.ewma === null
        ? latencyMs
        : ALPHA * latencyMs + (1 - ALPHA) * this.ewma;
  }

  snapshot(): LatencySnapshot {
    const sorted = [...this.samples].sort((a, b) => a - b);
    return {
      samples: [...this.samples],
      last: this.samples.at(-1) ?? null,
      ewma: this.ewma,
      p50: percentile(sorted, 0.5),
      p95: percentile(sorted, 0.95),
      successRate: this.total === 0 ? null : this.successes / this.total,
      total: this.total,
    };
  }

  reset() {
    this.samples = [];
    this.ewma = null;
    this.successes = 0;
    this.total = 0;
  }
}

export function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}
