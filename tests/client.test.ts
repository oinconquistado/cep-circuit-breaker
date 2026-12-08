import { describe, expect, it } from "vitest";
import { CepClient } from "@/lib/cep/client";
import {
  type FetchJsonOptions,
  type HttpResponse,
  TransportError,
} from "@/lib/http/fetch-json";

const OK = {
  cep: "01001-000",
  logradouro: "Praça da Sé",
  bairro: "Sé",
  localidade: "São Paulo",
  uf: "SP",
  ibge: "3550308",
};

type Handler = (url: string, opts: FetchJsonOptions) => Promise<HttpResponse>;
const BRASIL = { cep: "01001000", state: "SP", city: "São Paulo" };
const ok = (body: unknown = OK, latencyMs = 50): HttpResponse => ({
  status: 200,
  body,
  rawText: "",
  latencyMs,
  simulated: false,
});
const okFor = (url: string, latencyMs = 50) =>
  ok(url.includes("brasilapi") ? BRASIL : OK, latencyMs);

function makeClient(handler: Handler) {
  let now = 1_000_000;
  const calls: string[] = [];
  const client = new CepClient({
    now: () => now,
    fetchJson: async (url, opts) => {
      calls.push(new URL(url).hostname);
      return handler(url, opts);
    },
  });
  return { client, calls, advance: (ms: number) => (now += ms) };
}

const down: Handler = async (url) => {
  if (url.includes("opencep")) throw new TransportError("unreachable", 5, true);
  return ok();
};

describe("CepClient", () => {
  it("failover: pula o provedor que caiu e responde pelo próximo", async () => {
    const { client, calls } = makeClient(down);
    const result = await client.lookup("01001000", "failover");
    expect(result.status).toBe("found");
    expect(result.servedBy).toBe("viacep");
    expect(calls).toEqual(["opencep.com", "viacep.com.br"]);
  });

  it("abre o circuito e passa a pular sem tocar a rede", async () => {
    const { client, calls } = makeClient(down);
    client.updateSettings({ failureThreshold: 2 });
    await client.lookup("01001000", "failover");
    await client.lookup("01001000", "failover");
    calls.length = 0;
    const third = await client.lookup("01001000", "failover");
    expect(third.attempts[0].outcome).toBe("circuit_open");
    expect(calls).toEqual(["viacep.com.br"]);
  });

  it("sonda depois do cooldown fecha o circuito quando o provedor volta", async () => {
    let broken = true;
    const { client, advance } = makeClient(async (url) => {
      if (broken && url.includes("opencep"))
        throw new TransportError("timeout", 3000, false);
      return ok();
    });
    client.updateSettings({ failureThreshold: 1, cooldownMs: 10_000 });
    await client.lookup("01001000", "failover");
    expect(client.getSnapshot().providers[0].circuit.state).toBe("open");
    broken = false;
    advance(10_000);
    const r = await client.lookup("01001000", "failover");
    expect(r.attempts[0]).toMatchObject({
      provider: "opencep",
      outcome: "found",
      probe: true,
    });
    expect(client.getSnapshot().providers[0].circuit.state).toBe("closed");
  });

  it("não encontrado não conta como falha e confirma no próximo provedor", async () => {
    const { client } = makeClient(async (url) => {
      if (url.includes("viacep")) return ok({ erro: "true" });
      return {
        status: 404,
        body: { error: true, name: "CepPromiseError", type: "service_error" },
        rawText: "",
        latencyMs: 20,
        simulated: false,
      };
    });
    client.updateSettings({ failureThreshold: 1 });
    const r = await client.lookup("00000000", "failover");
    expect(r.status).toBe("not_found");
    expect(r.attempts).toHaveLength(3);
    expect(
      client.getSnapshot().providers.every((p) => p.circuit.state === "closed"),
    ).toBe(true);
  });

  it("cota esgotada pula o provedor", async () => {
    const { client, calls } = makeClient(async () => ok());
    client.updateSettings({ quotaPerMinute: 1 });
    await client.lookup("01001000", "failover");
    calls.length = 0;
    const r = await client.lookup("01001000", "failover");
    expect(r.attempts[0].outcome).toBe("quota_exhausted");
    expect(calls).toEqual(["viacep.com.br"]);
  });

  it("round-robin alterna o primeiro provedor", async () => {
    const { client } = makeClient(async (url) => okFor(url));
    const served = [];
    for (let i = 0; i < 3; i++)
      served.push((await client.lookup("01001000", "round_robin")).servedBy);
    expect(served).toEqual(["opencep", "viacep", "brasilapi"]);
  });

  it("fastest prefere a menor latência medida", async () => {
    const latency: Record<string, number> = {
      "opencep.com": 300,
      "viacep.com.br": 30,
      "brasilapi.com.br": 100,
    };
    const { client } = makeClient(async (url) =>
      okFor(url, latency[new URL(url).hostname]),
    );
    await client.lookup("01001000", "compare");
    const r = await client.lookup("01001000", "fastest");
    expect(r.servedBy).toBe("viacep");
  });

  it("race cancela os perdedores sem contar falha", async () => {
    const { client } = makeClient(
      (url, opts) =>
        new Promise((resolve, reject) => {
          if (url.includes("viacep")) return resolve(ok());
          opts.signal?.addEventListener("abort", () =>
            reject(new TransportError("aborted", 1, false)),
          );
        }),
    );
    const r = await client.lookup("01001000", "race");
    expect(r.servedBy).toBe("viacep");
    expect(r.attempts.filter((a) => a.outcome === "aborted")).toHaveLength(2);
    expect(
      client
        .getSnapshot()
        .providers.every((p) => p.circuit.consecutiveFailures === 0),
    ).toBe(true);
  });

  it("todos fora: erro de indisponibilidade geral", async () => {
    const { client } = makeClient(async () => ({
      status: 503,
      body: {},
      rawText: "",
      latencyMs: 5,
      simulated: true,
    }));
    const r = await client.lookup("01001000", "failover");
    expect(r).toMatchObject({
      status: "failed",
      errorCode: "all_providers_unavailable",
    });
  });

  it("buscas iguais simultâneas compartilham a mesma promessa", async () => {
    const { client, calls } = makeClient(async () => ok());
    const [a, b] = await Promise.all([
      client.lookup("01001000", "failover"),
      client.lookup("01001000", "failover"),
    ]);
    expect(a).toBe(b);
    expect(calls).toHaveLength(1);
  });
});

describe("recursos liga/desliga", () => {
  it("circuit breaker desligado: continua chamando o provedor que falha", async () => {
    const { client, calls } = makeClient(down);
    client.updateSettings({ failureThreshold: 1 });
    client.setFeature("circuitBreaker", false);
    await client.lookup("01001000", "failover");
    await client.lookup("01001000", "failover");
    expect(calls.filter((c) => c === "opencep.com")).toHaveLength(2);
    expect(client.getSnapshot().providers[0].counters.blockedByCircuit).toBe(0);
  });

  it("failover desligado: para no primeiro provedor", async () => {
    const { client, calls } = makeClient(down);
    client.setFeature("failover", false);
    const r = await client.lookup("01001000", "failover");
    expect(r.status).toBe("failed");
    expect(calls).toEqual(["opencep.com"]);
  });

  it("sem cota local, o limite do servidor devolve 429 simulado sem tocar a rede", async () => {
    const { client, calls } = makeClient(async (url, opts) =>
      opts.fault === "rate_limited"
        ? {
            status: 429,
            body: {},
            rawText: "{}",
            latencyMs: 5,
            simulated: true,
          }
        : okFor(url),
    );
    client.setFeature("localQuota", false);
    client.updateSettings({ serverLimitPerMinute: 2, failureThreshold: 5 });
    for (let i = 0; i < 3; i++) await client.lookup("01001000", "failover");
    const opencep = client.getSnapshot().providers[0];
    expect(opencep.counters).toMatchObject({
      ok: 2,
      serverRejected: 1,
      failed: 1,
    });
    expect(calls.filter((c) => c === "opencep.com")).toHaveLength(3);
  });

  it("esgotar a cota local faz o provedor ser pulado", async () => {
    const { client, calls } = makeClient(async (url) => okFor(url));
    client.exhaustQuota("opencep");
    const r = await client.lookup("01001000", "failover");
    expect(r.attempts[0].outcome).toBe("quota_exhausted");
    expect(calls).toEqual(["viacep.com.br"]);
    expect(
      client.getSnapshot().requests.some((q) => q.state === "blocked"),
    ).toBe(true);
  });

  it("console de rede registra cada chamada com status e latência", async () => {
    const { client } = makeClient(async (url) => okFor(url, 42));
    await client.lookup("01001000", "compare");
    const reqs = client.getSnapshot().requests;
    expect(reqs).toHaveLength(3);
    expect(
      reqs.every(
        (q) => q.state === "done" && q.status === 200 && q.latencyMs === 42,
      ),
    ).toBe(true);
    expect(
      client.getSnapshot().providers.every((p) => p.counters.network === 1),
    ).toBe(true);
  });

  it("rajada faz BURST_SIZE buscas", async () => {
    const { client } = makeClient(async (url) => okFor(url));
    client.setFeature("localQuota", false);
    client.setFeature("serverLimit", false);
    await client.startTraffic("01001000", "burst");
    expect(client.getSnapshot().totals.lookups).toBe(10);
    expect(client.getSnapshot().traffic.mode).toBe("idle");
  });
});
