import type { HttpResponse } from "@/lib/http/fetch-json";
import {
  type Address,
  brasilApiErrorSchema,
  brasilApiRawSchema,
  openCepRawSchema,
  type ProviderId,
  viaCepNotFoundSchema,
  viaCepRawSchema,
} from "@/lib/validation/cep";

/** O veredito de um provedor sobre uma resposta que chegou. */
export type ParseOutcome =
  | { kind: "found"; address: Address }
  | { kind: "not_found" }
  | { kind: "http_error" }
  | { kind: "rate_limited" }
  | { kind: "malformed_response"; issue: string };

export type Provider = {
  id: ProviderId;
  name: string;
  docsUrl: string;
  url: (cep: string) => string;
  /** Como esse provedor diz "não existe". Mostrado na tela para explicar o parse. */
  notFoundShape: string;
  parse: (response: HttpResponse) => ParseOutcome;
};

const digits = (value: string) => value.replace(/\D/g, "");

function toNumber(value: string | number | undefined): number | null {
  if (value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Status que não são 2xx/404 têm o mesmo significado em todos os provedores. */
function commonStatus(response: HttpResponse): ParseOutcome | null {
  if (response.status === 429) return { kind: "rate_limited" };
  if (response.status >= 500) return { kind: "http_error" };
  return null;
}

function malformed(issue: string): ParseOutcome {
  return { kind: "malformed_response", issue };
}

export const openCep: Provider = {
  id: "opencep",
  name: "OpenCEP",
  docsUrl: "https://opencep.com",
  url: (cep) => `https://opencep.com/v1/${cep}`,
  notFoundShape: 'HTTP 404 + { "error": true }',
  parse(response) {
    const common = commonStatus(response);
    if (common) return common;
    if (response.status === 404) return { kind: "not_found" };
    if (response.status !== 200)
      return malformed(`status inesperado ${response.status}`);
    const raw = openCepRawSchema.safeParse(response.body);
    if (!raw.success) return malformed("corpo fora do schema do OpenCEP");
    const r = raw.data;
    return {
      kind: "found",
      address: {
        cep: digits(r.cep),
        street: r.logradouro,
        complement: r.complemento,
        neighborhood: r.bairro,
        city: r.localidade,
        state: r.uf.toUpperCase(),
        stateName: r.estado,
        ibgeCode: r.ibge,
        ddd: null,
        location: null,
        source: { provider: "opencep", upstream: null },
      },
    };
  },
};

export const viaCep: Provider = {
  id: "viacep",
  name: "ViaCEP",
  docsUrl: "https://viacep.com.br",
  url: (cep) => `https://viacep.com.br/ws/${cep}/json/`,
  notFoundShape: 'HTTP 200 + { "erro": "true" }',
  parse(response) {
    const common = commonStatus(response);
    if (common) return common;
    if (response.status !== 200)
      return malformed(`status inesperado ${response.status}`);
    // ViaCEP responde 200 até quando o CEP não existe: o "não achei" está no corpo.
    if (viaCepNotFoundSchema.safeParse(response.body).success)
      return { kind: "not_found" };
    const raw = viaCepRawSchema.safeParse(response.body);
    if (!raw.success) return malformed("corpo fora do schema do ViaCEP");
    const r = raw.data;
    return {
      kind: "found",
      address: {
        cep: digits(r.cep),
        street: r.logradouro,
        complement: r.complemento,
        neighborhood: r.bairro,
        city: r.localidade,
        state: r.uf.toUpperCase(),
        stateName: r.estado,
        ibgeCode: r.ibge,
        ddd: r.ddd,
        location: null,
        source: { provider: "viacep", upstream: null },
      },
    };
  },
};

export const brasilApi: Provider = {
  id: "brasilapi",
  name: "BrasilAPI",
  docsUrl: "https://brasilapi.com.br/docs#tag/CEP-V2",
  url: (cep) => `https://brasilapi.com.br/api/cep/v2/${cep}`,
  notFoundShape:
    'HTTP 404 + { "name": "CepPromiseError", "type": "service_error" }',
  parse(response) {
    const common = commonStatus(response);
    if (common) return common;
    if (response.status === 404) {
      // Decide pelo status e pelo `type`, nunca pelo texto da mensagem.
      const error = brasilApiErrorSchema.safeParse(response.body);
      return error.success
        ? { kind: "not_found" }
        : malformed("404 sem corpo de erro da BrasilAPI");
    }
    if (response.status !== 200)
      return malformed(`status inesperado ${response.status}`);
    const raw = brasilApiRawSchema.safeParse(response.body);
    if (!raw.success) return malformed("corpo fora do schema da BrasilAPI");
    const r = raw.data;
    const latitude = toNumber(r.location?.coordinates?.latitude);
    const longitude = toNumber(r.location?.coordinates?.longitude);
    return {
      kind: "found",
      address: {
        cep: digits(r.cep),
        street: r.street,
        complement: null,
        neighborhood: r.neighborhood,
        city: r.city,
        state: r.state.toUpperCase(),
        stateName: null,
        ibgeCode: r.ibge?.city ?? null,
        ddd: null,
        location:
          latitude !== null && longitude !== null
            ? { latitude, longitude }
            : null,
        source: { provider: "brasilapi", upstream: r.service },
      },
    };
  },
};

export const PROVIDERS: readonly Provider[] = [openCep, viaCep, brasilApi];

export const PROVIDER_BY_ID: Record<ProviderId, Provider> = {
  opencep: openCep,
  viacep: viaCep,
  brasilapi: brasilApi,
};
