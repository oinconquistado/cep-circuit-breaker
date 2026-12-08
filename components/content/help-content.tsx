import {
  IconCircleDashed,
  IconCircuitSwitchClosed,
  IconCircuitSwitchOpen,
  type Icon as TablerIcon,
} from "@tabler/icons-react";
import { Chip, type Tone } from "@/components/app/ui";
import { Icon } from "@/components/icon";
import { STRATEGIES } from "@/lib/cep/client";
import { PROVIDERS } from "@/lib/cep/providers";
import { ERROR_CATALOG, ERROR_CODES } from "@/lib/errors/catalog";
import { STRATEGY_LABELS } from "@/lib/ui/labels";

/*
 * Conteúdo do modal "Como funciona". Componentes de servidor: o texto vai no HTML
 * estático da página (indexável) e o modal só decide qual seção mostrar.
 */

export function HelpOverview() {
  return (
    <div className="flex max-w-160 flex-col gap-3.5">
      <div className="flex gap-1.5">
        <Chip tone="accent">Resilience patterns</Chip>
        <Chip>100% no navegador</Chip>
      </div>
      <h3 className="m-0 text-2xl leading-8 font-semibold tracking-tight">
        Failover, rate limiting e observabilidade entre três APIs de CEP
      </h3>
      <p className="m-0 text-sm leading-6 text-ink-2">
        OpenCEP, ViaCEP e BrasilAPI respondem o mesmo dado em formatos
        diferentes, com latências e limites diferentes. Aqui você derruba um
        serviço, deixa outro lento, estoura a cota e vê como o app decide para
        onde ir, quando parar de insistir e o que mostrar para o usuário.
      </p>
      <p className="m-0 text-sm leading-6 text-ink-2">
        Sem backend: as chamadas saem direto do seu navegador para as APIs
        públicas, que liberam CORS. As falhas simuladas nunca tocam a rede.
      </p>
      <p className="m-0 text-body text-muted">
        Feito com Next.js, Tailwind CSS e Zod.
      </p>
    </div>
  );
}

const STATES: { name: string; tone: Tone; icon: TablerIcon; text: string }[] = [
  {
    name: "Fechado",
    tone: "ok",
    icon: IconCircuitSwitchClosed,
    text: "Tudo passa. Cada falha seguida soma; um sucesso zera a contagem. Ao atingir o limite, o circuito abre.",
  },
  {
    name: "Aberto",
    tone: "bad",
    icon: IconCircuitSwitchOpen,
    text: "Chamadas são recusadas na hora, sem tocar a rede (fail fast). O usuário não espera um timeout que já sabemos que vai acontecer.",
  },
  {
    name: "Meio-aberto",
    tone: "warn",
    icon: IconCircleDashed,
    text: "Depois do cooldown, uma única chamada de teste (a sonda) passa. Sucesso fecha o circuito; falha abre de novo.",
  },
];

export function HelpStates() {
  return (
    <div className="flex flex-col gap-3.5">
      <h3 className="m-0 text-xl font-semibold">Os três estados do circuito</h3>
      <div className="grid gap-3 md:grid-cols-3">
        {STATES.map((state, i) => (
          <div
            key={state.name}
            style={{ animationDelay: `${i * 60}ms` }}
            className="flex animate-rise flex-col gap-2.5 rounded-xl border border-line p-4"
          >
            <Chip
              tone={state.tone}
              className="gap-1.5 self-start rounded-full px-2.5 py-1 text-xs font-semibold"
            >
              <Icon as={state.icon} size="sm" />
              {state.name}
            </Chip>
            <p className="m-0 text-body text-ink-2">{state.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const MAPPING = [
  ["cep", "cep (com hífen)", "cep (com hífen)", "cep (só dígitos)"],
  ["street", "logradouro", "logradouro", "street"],
  ["neighborhood", "bairro", "bairro", "neighborhood"],
  ["city", "localidade", "localidade", "city"],
  ["state", "uf", "uf", "state"],
  ["ibgeCode", "ibge", "ibge", "ibge.city"],
  ["ddd", "—", "ddd", "—"],
  ["location", "—", "—", "location.coordinates (string → número)"],
  ["source.upstream", "—", "—", "service (agregador)"],
];

const TABLE_HEAD =
  "bg-sunken text-micro font-semibold tracking-wider text-ink-3 uppercase";

export function HelpContract() {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="m-0 text-xl font-semibold">Padronizando as respostas</h3>
      <p className="m-0 max-w-170 text-body text-ink-2">
        Cada provedor passa por um schema Zod próprio e é convertido para um
        único contrato, <span className="font-mono">Address</span>. Texto vazio
        vira <span className="font-mono">null</span>, CEP vira 8 dígitos e
        coordenadas viram número. O resto do app nunca sabe de qual API o dado
        veio.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full border-collapse text-left">
          <thead className={TABLE_HEAD}>
            <tr>
              <th className="px-3 py-2 font-semibold">Address</th>
              {PROVIDERS.map((p) => (
                <th key={p.id} className="px-3 py-2 font-semibold">
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono text-xs">
            {MAPPING.map(([field, ...cells]) => (
              <tr key={field} className="border-t border-divider">
                <td className="px-3 py-2 font-medium text-ink">{field}</td>
                {cells.map((cell, i) => (
                  <td key={PROVIDERS[i].id} className="px-3 py-2 text-ink-3">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-divider">
              <td className="px-3 py-2 font-medium text-ink">não encontrado</td>
              {PROVIDERS.map((p) => (
                <td key={p.id} className="px-3 py-2 text-ink-3">
                  {p.notFoundShape}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HelpErrors() {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="m-0 text-xl font-semibold">Catálogo de erros</h3>
      <p className="m-0 max-w-170 text-body text-ink-2">
        O código decide o ramo; a frase para o usuário vem deste catálogo. "Não
        encontrado" é uma resposta do serviço, não uma falha, e por isso não
        conta para abrir o circuito.
      </p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full border-collapse text-left">
          <thead className={TABLE_HEAD}>
            <tr>
              <th className="px-3 py-2 font-semibold">Código</th>
              <th className="px-3 py-2 font-semibold">O usuário vê</th>
              <th className="px-3 py-2 font-semibold">O time lê</th>
              <th className="px-3 py-2 font-semibold">Abre o circuito?</th>
            </tr>
          </thead>
          <tbody className="text-xs">
            {ERROR_CODES.map((code) => {
              const entry = ERROR_CATALOG[code];
              return (
                <tr key={code} className="border-t border-divider align-top">
                  <td className="px-3 py-2.5 font-mono font-medium break-all">
                    {code}
                  </td>
                  <td className="px-3 py-2.5 text-ink">{entry.user}</td>
                  <td className="px-3 py-2.5 text-ink-3">{entry.tech}</td>
                  <td className="px-3 py-2.5">
                    <Chip tone={entry.tripsBreaker ? "bad" : "neutral"}>
                      {entry.tripsBreaker ? "conta falha" : "não"}
                    </Chip>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HelpStrategies() {
  return (
    <div className="flex flex-col gap-3.5">
      <h3 className="m-0 text-xl font-semibold">Estratégias de roteamento</h3>
      <div className="grid gap-3 md:grid-cols-2">
        {STRATEGIES.map((id, i) => (
          <div
            key={id}
            style={{ animationDelay: `${i * 50}ms` }}
            className="flex animate-rise flex-col gap-1.5 rounded-xl border border-line p-4"
          >
            <span className="text-sm font-semibold">
              {STRATEGY_LABELS[id].name}{" "}
              <span className="font-mono text-micro font-normal text-muted">
                {id}
              </span>
            </span>
            <p className="m-0 text-body text-ink-2">
              {STRATEGY_LABELS[id].description}
            </p>
          </div>
        ))}
      </div>
      <p className="m-0 text-xs text-muted">
        Corrida e comparar disparam nos três provedores e consomem cota de
        todos; failover e round-robin consomem uma chamada por busca quando tudo
        vai bem.
      </p>
    </div>
  );
}
