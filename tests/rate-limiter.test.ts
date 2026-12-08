import { describe, expect, it } from "vitest";
import { percentile } from "@/lib/resilience/latency";
import { SlidingWindowLimiter } from "@/lib/resilience/rate-limiter";

describe("SlidingWindowLimiter", () => {
  it("recusa acima do limite e libera quando a janela desliza", () => {
    let now = 0;
    const limiter = new SlidingWindowLimiter(2, 1000, () => now);
    expect(limiter.tryAcquire()).toBe(true);
    now = 500;
    expect(limiter.tryAcquire()).toBe(true);
    expect(limiter.tryAcquire()).toBe(false);
    expect(limiter.snapshot()).toMatchObject({
      used: 2,
      remaining: 0,
      resetAt: 1000,
    });
    now = 1000;
    expect(limiter.tryAcquire()).toBe(true);
    expect(limiter.snapshot().used).toBe(2);
  });
});

describe("percentile", () => {
  it("calcula p50 e p95 por ranking", () => {
    const sorted = Array.from({ length: 20 }, (_, i) => (i + 1) * 10);
    expect(percentile(sorted, 0.5)).toBe(100);
    expect(percentile(sorted, 0.95)).toBe(190);
    expect(percentile([], 0.5)).toBeNull();
  });
});
