import { z } from "zod";

/**
 * Entrada do usuário: aceita "01001-000", "01001000", " 01001 000 ".
 * Normaliza (remove tudo que não é dígito) antes de validar.
 */
export const cepInputSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ""))
  .pipe(z.string().length(8, { message: "invalid_cep" }));

export type Cep = z.output<typeof cepInputSchema>;

export function parseCep(input: string): Cep | null {
  const result = cepInputSchema.safeParse(input ?? "");
  return result.success ? result.data : null;
}

export function formatCep(cep: string): string {
  const digits = cep.replace(/\D/g, "").slice(0, 8);
  return digits.length > 5
    ? `${digits.slice(0, 5)}-${digits.slice(5)}`
    : digits;
}

/** String vazia ou só espaços vira null: "", "   " e ausente têm o mesmo veredito. */
const text = z
  .string()
  .optional()
  .nullable()
  .transform((value) => {
    const trimmed = value?.trim().replace(/\s+/g, " ") ?? "";
    return trimmed === "" ? null : trimmed;
  });

// ---------- Respostas brutas de cada provedor ----------

/** OpenCEP — GET https://opencep.com/v1/{cep}. 404 + {"error":true} quando não existe. */
export const openCepRawSchema = z.object({
  cep: z.string(),
  logradouro: text,
  complemento: text,
  bairro: text,
  localidade: z.string(),
  uf: z.string().length(2),
  estado: text,
  ibge: text,
});

/** ViaCEP — GET https://viacep.com.br/ws/{cep}/json/. 200 + {"erro":"true"} quando não existe. */
export const viaCepRawSchema = z.object({
  cep: z.string(),
  logradouro: text,
  complemento: text,
  bairro: text,
  localidade: z.string(),
  uf: z.string().length(2),
  estado: text,
  ibge: text,
  ddd: text,
});

export const viaCepNotFoundSchema = z.object({
  erro: z.union([z.literal(true), z.literal("true")]),
});

/** BrasilAPI v2 — GET https://brasilapi.com.br/api/cep/v2/{cep}. 404 + CepPromiseError quando não existe. */
export const brasilApiRawSchema = z.object({
  cep: z.string(),
  state: z.string().length(2),
  city: z.string(),
  neighborhood: text,
  street: text,
  service: text,
  ibge: z.object({ city: text }).partial().optional(),
  location: z
    .object({
      coordinates: z
        .object({
          latitude: z.union([z.string(), z.number()]).optional(),
          longitude: z.union([z.string(), z.number()]).optional(),
        })
        .partial()
        .optional(),
    })
    .partial()
    .optional(),
});

export const brasilApiErrorSchema = z.object({
  name: z.string(),
  type: z.string(),
});

// ---------- Contrato normalizado (o que a tela consome) ----------

export const providerIdSchema = z.enum(["opencep", "viacep", "brasilapi"]);
export type ProviderId = z.output<typeof providerIdSchema>;

export const addressSchema = z.object({
  cep: z.string().length(8),
  street: z.string().nullable(),
  complement: z.string().nullable(),
  neighborhood: z.string().nullable(),
  city: z.string(),
  state: z.string().length(2),
  stateName: z.string().nullable(),
  ibgeCode: z.string().nullable(),
  ddd: z.string().nullable(),
  location: z
    .object({ latitude: z.number(), longitude: z.number() })
    .nullable(),
  source: z.object({
    provider: providerIdSchema,
    /** Quando o provedor é um agregador (BrasilAPI), qual base respondeu de fato. */
    upstream: z.string().nullable(),
  }),
});

export type Address = z.output<typeof addressSchema>;
