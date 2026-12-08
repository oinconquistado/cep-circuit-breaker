import { describe, expect, it } from "vitest";
import { CircuitBreaker } from "@/lib/resilience/circuit-breaker";

function setup(threshold = 3, cooldownMs = 1000) {
  let now = 0;
  const breaker = new CircuitBreaker(
    { failureThreshold: threshold, cooldownMs },
    () => now,
  );
  return { breaker, advance: (ms: number) => (now += ms) };
}

describe("CircuitBreaker", () => {
  it("abre depois de N falhas seguidas", () => {
    const { breaker } = setup(3);
    breaker.onFailure();
    breaker.onFailure();
    expect(breaker.snapshot().state).toBe("closed");
    breaker.onFailure();
    expect(breaker.snapshot().state).toBe("open");
    expect(breaker.admit().allowed).toBe(false);
  });

  it("um sucesso zera a contagem de falhas", () => {
    const { breaker } = setup(3);
    breaker.onFailure();
    breaker.onFailure();
    breaker.onSuccess();
    breaker.onFailure();
    expect(breaker.snapshot()).toMatchObject({
      state: "closed",
      consecutiveFailures: 1,
    });
  });

  it("vira meio-aberto depois do cooldown e admite uma única sonda", () => {
    const { breaker, advance } = setup(1, 1000);
    breaker.onFailure();
    expect(breaker.snapshot().retryAt).toBe(1000);
    advance(999);
    expect(breaker.admit().allowed).toBe(false);
    advance(1);
    expect(breaker.snapshot().state).toBe("half_open");
    expect(breaker.admit()).toEqual({ allowed: true, probe: true });
    expect(breaker.admit().allowed).toBe(false);
  });

  it("sonda bem-sucedida fecha; sonda com falha reabre", () => {
    const { breaker, advance } = setup(1, 1000);
    breaker.onFailure();
    advance(1000);
    breaker.admit();
    breaker.onSuccess();
    expect(breaker.snapshot().state).toBe("closed");

    breaker.onFailure();
    advance(1000);
    breaker.admit();
    breaker.onFailure();
    expect(breaker.snapshot().state).toBe("open");
  });

  it("release libera a sonda sem decidir a saúde", () => {
    const { breaker, advance } = setup(1, 1000);
    breaker.onFailure();
    advance(1000);
    breaker.admit();
    breaker.release();
    expect(breaker.snapshot().state).toBe("half_open");
    expect(breaker.admit().allowed).toBe(true);
  });
});
