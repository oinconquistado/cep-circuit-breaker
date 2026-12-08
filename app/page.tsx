import {
  IconBrandGithub,
  IconCircleCheck,
  IconCircleHalf2,
  IconCircleX,
} from "@tabler/icons-react";
import { Icon } from "@/components/icon";
import { Simulator } from "@/components/simulator/simulator";
import { Card, Tag } from "@/components/ui";
import { STRATEGIES } from "@/lib/cep/client";
import { PROVIDERS } from "@/lib/cep/providers";
import { ERROR_CATALOG, ERROR_CODES } from "@/lib/errors/catalog";
import { STRATEGY_LABELS } from "@/lib/ui/labels";

// A página inteira é pré-renderizada; só o painel interativo roda no navegador.
export const ensureStatic = "navigation";

const REPO_URL = "https://github.com/oinconquistado/cep-circuit-breaker";

const STATES = [
  {
    icon: IconCircleCheck,
    tone: "ok" as const,
    name: "Fechado",
    text: "Tudo passa. Cada falha seguida soma; um sucesso zera a contagem. Ao atingir o limite, o circuito abre.",
  },
  {
    icon: IconCircleX,
    tone: "bad" as const,
    name: "Aberto",
    text: "Chamadas são recusadas na hora, sem tocar a rede (fail fast). O usuário não espera um timeout que já sabemos que vai acontecer.",
  },
  {
    icon: IconCircleHalf2,
    tone: "warn" as const,
    name: "Meio-aberto",
    text: "Depois do cooldown, uma única chamada de teste (a sonda) passa. Sucesso fecha o circuito; falha abre de novo.",
  },
];

const FIELD_MAP = [
  {
    field: "cep",
    opencep: "cep (com hífen)",
    viacep: "cep (com hífen)",
    brasilapi: "cep (só dígitos)",
  },
  {
    field: "street",
    opencep: "logradouro",
    viacep: "logradouro",
    brasilapi: "street",
  },
  {
    field: "neighborhood",
    opencep: "bairro",
    viacep: "bairro",
    brasilapi: "neighborhood",
  },
  {
    field: "city",
    opencep: "localidade",
    viacep: "localidade",
    brasilapi: "city",
  },
  { field: "state", opencep: "uf", viacep: "uf", brasilapi: "state" },
  {
    field: "ibgeCode",
    opencep: "ibge",
    viacep: "ibge",
    brasilapi: "ibge.city",
  },
  { field: "ddd", opencep: "—", viacep: "ddd", brasilapi: "—" },
  {
    field: "location",
    opencep: "—",
    viacep: "—",
    brasilapi: "location.coordinates (string → número)",
  },
  {
    field: "source.upstream",
    opencep: "—",
    viacep: "—",
    brasilapi: "service (agregador)",
  },
];

export default function Home() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone="accent">Resilience patterns</Tag>
          <Tag>100% no navegador</Tag>
        </div>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">
          <span translate="no">CEP Circuit Breaker</span>: failover, rate
          limiting e observabilidade entre três APIs de CEP
        </h1>
        <p className="max-w-3xl text-muted">
          OpenCEP, ViaCEP e BrasilAPI respondem o mesmo dado em formatos
          diferentes, com latências e limites diferentes. Aqui você derruba um
          serviço, deixa outro lento, estoura a cota e vê como o app decide para
          onde ir, quando parar de insistir e o que mostrar para o usuário.
        </p>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          <Icon as={IconBrandGithub} />
          Código no GitHub
        </a>
      </header>

      <Simulator />

      <section
        className="grid gap-4 md:grid-cols-3"
        aria-labelledby="states-title"
      >
        <h2 id="states-title" className="text-xl font-semibold md:col-span-3">
          Os três estados do circuito
        </h2>
        {STATES.map((state) => (
          <Card key={state.name}>
            <div className="flex flex-col gap-2">
              <Tag tone={state.tone}>
                <Icon as={state.icon} className="size-3.5" />
                {state.name}
              </Tag>
              <p className="text-sm text-muted">{state.text}</p>
            </div>
          </Card>
        ))}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="parse-title">
        <div className="flex flex-col gap-1">
          <h2 id="parse-title" className="text-xl font-semibold">
            Padronizando as respostas
          </h2>
          <p className="max-w-3xl text-sm text-muted">
            Cada provedor passa por um schema Zod próprio e é convertido para um
            único contrato, <code className="font-mono">Address</code>. Texto
            vazio vira <code className="font-mono">null</code>, CEP vira 8
            dígitos e coordenadas viram número. O resto do app nunca sabe de
            qual API o dado veio.
          </p>
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-sunken text-xs text-muted uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Address</th>
                {PROVIDERS.map((p) => (
                  <th key={p.id} className="px-3 py-2 font-medium">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FIELD_MAP.map((row) => (
                <tr key={row.field} className="border-t border-line">
                  <td className="px-3 py-2 font-mono">{row.field}</td>
                  <td className="px-3 py-2 font-mono text-muted">
                    {row.opencep}
                  </td>
                  <td className="px-3 py-2 font-mono text-muted">
                    {row.viacep}
                  </td>
                  <td className="px-3 py-2 font-mono text-muted">
                    {row.brasilapi}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-line bg-sunken">
                <td className="px-3 py-2 font-medium">não encontrado</td>
                {PROVIDERS.map((p) => (
                  <td
                    key={p.id}
                    className="px-3 py-2 font-mono text-xs text-muted"
                  >
                    {p.notFoundShape}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        className="flex flex-col gap-4"
        aria-labelledby="strategies-title"
      >
        <h2 id="strategies-title" className="text-xl font-semibold">
          Estratégias de roteamento
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STRATEGIES.map((s) => (
            <div
              key={s}
              className="rounded-xl border border-line bg-surface p-4"
            >
              <dt className="font-medium">{STRATEGY_LABELS[s].name}</dt>
              <dd className="mt-1 text-sm text-muted">
                {STRATEGY_LABELS[s].description}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="errors-title">
        <div className="flex flex-col gap-1">
          <h2 id="errors-title" className="text-xl font-semibold">
            Catálogo de erros
          </h2>
          <p className="max-w-3xl text-sm text-muted">
            O código decide o ramo; a frase para o usuário vem deste catálogo.
            "Não encontrado" é uma resposta do serviço, não uma falha, e por
            isso não conta para abrir o circuito.
          </p>
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-sunken text-xs text-muted uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Código</th>
                <th className="px-3 py-2 font-medium">O usuário vê</th>
                <th className="px-3 py-2 font-medium">O time lê</th>
                <th className="px-3 py-2 font-medium">Abre o circuito?</th>
              </tr>
            </thead>
            <tbody>
              {ERROR_CODES.map((code) => (
                <tr key={code} className="border-t border-line align-top">
                  <td className="px-3 py-2 font-mono text-xs">{code}</td>
                  <td className="px-3 py-2">{ERROR_CATALOG[code].user}</td>
                  <td className="px-3 py-2 text-muted">
                    {ERROR_CATALOG[code].tech}
                  </td>
                  <td className="px-3 py-2">
                    {ERROR_CATALOG[code].tripsBreaker ? (
                      <Tag tone="bad">conta falha</Tag>
                    ) : (
                      <Tag>não</Tag>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="border-t border-line pt-6 text-sm text-muted">
        Sem backend: as chamadas saem direto do seu navegador para as APIs
        públicas, que liberam CORS. As falhas simuladas nunca tocam a rede.
        Feito com Next.js, Tailwind CSS e Zod.
      </footer>
    </div>
  );
}
