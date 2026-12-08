import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJson, TransportError } from "@/lib/http/fetch-json";

afterEach(() => vi.unstubAllGlobals());

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
    return "ok";
  } catch (error) {
    return error instanceof TransportError
      ? `${error.code}:${error.simulated}`
      : "other";
  }
}

describe("fetchJson", () => {
  it("resposta 500 volta como resposta, não como erro de transporte", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response('{"x":1}', { status: 500 })),
    );
    const r = await fetchJson("https://x.test", { timeoutMs: 1000 });
    expect(r).toMatchObject({ status: 500, body: { x: 1 }, simulated: false });
  });

  it("TypeError do fetch vira unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))),
    );
    expect(await codeOf(fetchJson("https://x.test", { timeoutMs: 1000 }))).toBe(
      "unreachable:false",
    );
  });

  it("estouro de prazo vira timeout; cancelamento do chamador vira aborted", async () => {
    const hang = vi.fn(
      (_: string, init: RequestInit) =>
        new Promise((_r, reject) =>
          init.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          ),
        ),
    );
    vi.stubGlobal("fetch", hang);
    expect(await codeOf(fetchJson("https://x.test", { timeoutMs: 30 }))).toBe(
      "timeout:false",
    );
    const controller = new AbortController();
    const pending = fetchJson("https://x.test", {
      timeoutMs: 5000,
      signal: controller.signal,
    });
    controller.abort();
    expect(await codeOf(pending)).toBe("aborted:false");
  });

  it("falhas simuladas não tocam a rede", async () => {
    const spy = vi.fn();
    vi.stubGlobal("fetch", spy);
    expect(
      await codeOf(
        fetchJson("https://x.test", { timeoutMs: 1000, fault: "down" }),
      ),
    ).toBe("unreachable:true");
    expect(
      await codeOf(
        fetchJson("https://x.test", { timeoutMs: 50, fault: "slow" }),
      ),
    ).toBe("timeout:true");
    const r = await fetchJson("https://x.test", {
      timeoutMs: 1000,
      fault: "rate_limited",
    });
    expect(r).toMatchObject({ status: 429, simulated: true });
    expect(spy).not.toHaveBeenCalled();
  });
});
