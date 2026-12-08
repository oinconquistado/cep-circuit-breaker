import { describe, expect, it } from "vitest";
import { brasilApi, openCep, viaCep } from "@/lib/cep/providers";
import type { HttpResponse } from "@/lib/http/fetch-json";
import { formatCep, parseCep } from "@/lib/validation/cep";

const res = (status: number, body: unknown): HttpResponse => ({
  status,
  body,
  rawText: JSON.stringify(body),
  latencyMs: 10,
  simulated: false,
});

// Respostas reais capturadas em 2026-12-08.
const OPENCEP_OK = {
  cep: "01001-000",
  logradouro: "Praça da Sé",
  complemento: "lado ímpar",
  unidade: "",
  bairro: "Sé",
  localidade: "São Paulo",
  uf: "SP",
  estado: "São Paulo",
  regiao: "Sudeste",
  ibge: "3550308",
};
const VIACEP_OK = { ...OPENCEP_OK, gia: "1004", ddd: "11", siafi: "7107" };
const BRASILAPI_OK = {
  cep: "01001000",
  state: "SP",
  city: "São Paulo",
  neighborhood: "Sé",
  street: "Praça da Sé",
  service: "open-cep",
  ibge: { city: "3550308", state: "35" },
  location: {
    type: "Point",
    coordinates: { longitude: "-46.63611", latitude: "-23.5475" },
  },
};

describe("parseCep", () => {
  it("normaliza antes de validar", () => {
    expect(parseCep(" 01001-000 ")).toBe("01001000");
    expect(parseCep("0100100")).toBeNull();
    expect(parseCep("")).toBeNull();
    expect(formatCep("01001000")).toBe("01001-000");
  });
});

describe("normalização", () => {
  it("os três provedores produzem o mesmo endereço base", () => {
    const results = [
      openCep.parse(res(200, OPENCEP_OK)),
      viaCep.parse(res(200, VIACEP_OK)),
      brasilApi.parse(res(200, BRASILAPI_OK)),
    ];
    for (const r of results) {
      expect(r.kind).toBe("found");
      if (r.kind !== "found") continue;
      expect(r.address).toMatchObject({
        cep: "01001000",
        street: "Praça da Sé",
        neighborhood: "Sé",
        city: "São Paulo",
        state: "SP",
        ibgeCode: "3550308",
      });
    }
    const b = results[2];
    if (b.kind === "found") {
      expect(b.address.location).toEqual({
        latitude: -23.5475,
        longitude: -46.63611,
      });
      expect(b.address.source.upstream).toBe("open-cep");
    }
  });

  it("campo vazio vira null e campos opcionais podem faltar", () => {
    const { estado: _e, regiao: _r, ...semEstado } = OPENCEP_OK;
    const r = openCep.parse(res(200, { ...semEstado, complemento: "  " }));
    expect(r.kind === "found" && r.address.complement).toBeNull();
    expect(r.kind === "found" && r.address.stateName).toBeNull();
  });
});

describe("não encontrado: cada provedor diz de um jeito", () => {
  it("OpenCEP: 404", () =>
    expect(openCep.parse(res(404, { error: true })).kind).toBe("not_found"));
  it("ViaCEP: 200 com erro string ou boolean", () => {
    expect(viaCep.parse(res(200, { erro: "true" })).kind).toBe("not_found");
    expect(viaCep.parse(res(200, { erro: true })).kind).toBe("not_found");
  });
  it("BrasilAPI: 404 com CepPromiseError", () =>
    expect(
      brasilApi.parse(
        res(404, {
          name: "CepPromiseError",
          type: "service_error",
          message: "x",
        }),
      ).kind,
    ).toBe("not_found"));
});

describe("falhas", () => {
  it("5xx, 429 e corpo inválido", () => {
    expect(viaCep.parse(res(500, {})).kind).toBe("http_error");
    expect(brasilApi.parse(res(429, {})).kind).toBe("rate_limited");
    expect(
      openCep.parse({ ...res(200, undefined), rawText: "<html>" }).kind,
    ).toBe("malformed_response");
    expect(viaCep.parse(res(200, { cep: "1" })).kind).toBe(
      "malformed_response",
    );
  });
});
