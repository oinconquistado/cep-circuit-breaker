import {
  IconAlertTriangle,
  IconBell,
  IconId,
  IconMap,
  IconShoppingCart,
  IconTopologyStar3,
  IconTruck,
} from "@tabler/icons-react";
import { Chip, type Tone } from "@/components/app/ui";
import { Icon } from "@/components/icon";

/*
 * Conteúdo do modal "Sobre a simulação". Componentes de servidor: o texto vai no HTML
 * estático da página e o modal só decide qual seção mostrar.
 */

function Intro({ title, children }: { title: string; children: string }) {
  return (
    <div className="flex max-w-180 flex-col gap-2">
      <h3 className="m-0 text-2xl leading-8 font-semibold tracking-tight">
        {title}
      </h3>
      <p className="m-0 text-sm leading-6 text-ink-2">{children}</p>
    </div>
  );
}

function DefinitionList({
  title,
  tone,
  items,
}: {
  title: string;
  tone: Tone;
  items: [string, string][];
}) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-line p-4">
      <Chip tone={tone} className="self-start rounded-full px-2.5">
        {title}
      </Chip>
      <dl className="m-0 flex flex-col gap-2.5">
        {items.map(([name, desc]) => (
          <div
            key={name}
            className="grid gap-1 text-body sm:grid-def sm:gap-2.5"
          >
            <dt className="font-semibold">{name}</dt>
            <dd className="m-0 text-ink-3">{desc}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function AboutWhat() {
  return (
    <div className="flex flex-col gap-4.5">
      <Intro title="O que a ferramenta simula">
        Três APIs públicas de CEP fazem o papel de qualquer dependência externa:
        elas respondem o mesmo dado com formatos, latências e limites
        diferentes. Você provoca falhas reais ou simuladas e vê, chamada a
        chamada, como cada proteção muda o tempo de resposta, o custo e a
        mensagem que o usuário recebe.
      </Intro>
      <div className="grid gap-3.5 lg:grid-cols-2">
        <DefinitionList
          title="Falhas que você provoca"
          tone="bad"
          items={[
            [
              "Fora do ar",
              "Conexão recusada ou DNS falhando. O fetch nem chega ao servidor.",
            ],
            [
              "Lento",
              "A resposta demora mais que o timeout e segura quem está esperando.",
            ],
            ["Erro 500", "O servidor está no ar, mas não consegue atender."],
            [
              "Limite 429",
              "O provedor recusa porque você passou da cota dele.",
            ],
            [
              "Resposta corrompida",
              "Chega um JSON que não bate com o schema esperado.",
            ],
            [
              "Instável",
              "Metade das chamadas falha, o caso mais difícil de diagnosticar.",
            ],
          ]}
        />
        <DefinitionList
          title="Defesas que você liga e desliga"
          tone="ok"
          items={[
            ["Timeout", "Limita quanto tempo uma chamada pode custar."],
            ["Failover", "Troca de provedor quando o atual falha."],
            [
              "Circuit breaker",
              "Para de insistir em quem está falhando e testa a volta com uma sonda.",
            ],
            ["Cota local", "Conta as próprias chamadas para nunca tomar 429."],
            [
              "Estratégias",
              "Failover, round-robin, mais rápido, corrida ou comparar.",
            ],
            [
              "Contrato único",
              "Três formatos viram um Address; o resto do app não muda.",
            ],
          ]}
        />
      </div>
      <div className="grid gap-4 rounded-xl bg-sunken p-4 md:grid-cols-3">
        {[
          [
            "Experimente: sem proteção",
            "Desligue tudo e deixe o ViaCEP lento. Cada busca espera o provedor travado e o usuário fica olhando um carregamento.",
          ],
          [
            "Depois: proteção completa",
            "Ligue tudo e repita. O timeout corta a espera, o failover troca de provedor e o circuito para de insistir.",
          ],
          [
            "Compare os números",
            "Latência média, chamadas evitadas e respostas ao usuário mostram o efeito de cada decisão.",
          ],
        ].map(([title, body]) => (
          <div key={title} className="flex flex-col gap-1">
            <span className="text-body font-semibold">{title}</span>
            <span className="text-xs leading-5 text-ink-3">{body}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const USE_CASE_ICONS = [
  IconShoppingCart,
  IconTruck,
  IconBell,
  IconId,
  IconMap,
  IconTopologyStar3,
];

const USE_CASES = [
  [
    "Checkout e cadastro",
    "O endereço preenche pelo CEP mesmo com uma API fora. Se todas caírem, o formulário libera a digitação manual em vez de travar a compra.",
    "failover · timeout · fallback",
  ],
  [
    "Cálculo de frete",
    "Cotações em várias transportadoras ao mesmo tempo. A mais lenta não pode segurar a página; quem não respondeu a tempo fica de fora.",
    "corrida para leitura · timeout",
  ],
  [
    "Notificações",
    "SMS, e-mail e push com provedor reserva. Um 429 vira troca de provedor ou fila, não mensagem perdida.",
    "failover · cota local · fila",
  ],
  [
    "Dados cadastrais e crédito",
    "Bureaus diferentes devolvem formatos diferentes. Um contrato único deixa trocar de fornecedor sem mexer nas regras de negócio.",
    "contrato único · comparar",
  ],
  [
    "Mapas e geocodificação",
    "Cota por provedor evita estourar a fatura ou ser bloqueado no meio do mês.",
    "cota local · round-robin",
  ],
  [
    "Microsserviços internos",
    "O mesmo circuit breaker entre serviços do próprio sistema evita que uma falha derrube tudo em cascata.",
    "circuit breaker · timeout",
  ],
];

export function AboutUses() {
  return (
    <div className="flex flex-col gap-4.5">
      <Intro title="Onde isso aparece em uma aplicação real">
        Sempre que uma tela depende de um serviço de terceiro, a pergunta é a
        mesma: o que o usuário vê quando esse serviço some? Os padrões desta
        demo respondem isso em qualquer integração.
      </Intro>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {USE_CASES.map(([title, body, patterns], i) => (
          <div
            key={title}
            style={{ animationDelay: `${i * 50}ms` }}
            className="flex animate-rise flex-col gap-2 rounded-xl border border-line p-4"
          >
            <span
              aria-hidden="true"
              className="flex size-8.5 items-center justify-center rounded-lg bg-accent-soft text-accent-ink"
            >
              <Icon as={USE_CASE_ICONS[i]} />
            </span>
            <span className="text-sm font-semibold">{title}</span>
            <p className="m-0 text-body text-ink-2">{body}</p>
            <span className="mt-auto font-mono text-micro text-accent-ink">
              {patterns}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const PAY_TAG: Record<"use" | "care" | "no", [string, Tone]> = {
  use: ["Use", "ok"],
  care: ["Com cuidado", "warn"],
  no: ["Não use", "bad"],
};

const PAY_PATTERNS: [string, keyof typeof PAY_TAG, string, string][] = [
  [
    "Failover",
    "care",
    "Adquirente principal e reserva",
    "Se o principal cai, a transação vai para o reserva. Só troque em falhas que garantem que nada foi processado (conexão recusada, circuito aberto) e sempre com chave de idempotência.",
  ],
  [
    "Circuit breaker",
    "use",
    "Circuito por adquirente e bandeira",
    "Taxa de erro alta abre o circuito e o roteamento pula aquele caminho. A sonda do meio-aberto usa uma fração pequena do tráfego real.",
  ],
  [
    "Timeout",
    "care",
    "Estado desconhecido, não falha",
    "Depois do timeout, consulte o status; o que ficar pendente é fechado pela conciliação com o extrato do adquirente.",
  ],
  [
    "Cota local",
    "use",
    "Limites de bancos, Pix e antifraude",
    "APIs de pagamento e antifraude têm limites por segundo. Controlar a própria vazão evita 429 em pico, como na Black Friday.",
  ],
  [
    "Mais rápido",
    "use",
    "Roteamento inteligente",
    "Escolher o adquirente por latência, taxa de aprovação e custo por transação, recalculados continuamente.",
  ],
  [
    "Corrida",
    "no",
    "Nunca para cobrar",
    "Disparar a mesma cobrança em vários adquirentes pode gerar várias cobranças. Corrida só serve para leituras, como consulta de BIN ou cotação de câmbio.",
  ],
  [
    "Comparar",
    "use",
    "Tráfego sombra antes de migrar",
    "Mandar uma cópia das leituras para um provedor novo e comparar respostas e latência antes de colocar dinheiro nele.",
  ],
];

export function AboutPay() {
  return (
    <div className="flex flex-col gap-4">
      <Intro title="Sistemas de pagamento">
        Os mesmos padrões sustentam checkouts com vários adquirentes, gateways e
        PSPs. A diferença é que buscar um CEP duas vezes não custa nada; cobrar
        duas vezes custa dinheiro e confiança. Por isso cada padrão muda de
        regra quando a operação escreve, em vez de só ler.
      </Intro>
      <div className="flex items-center gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3">
        <span className="text-warn">
          <Icon as={IconAlertTriangle} />
          <span className="sr-only">Atenção</span>
        </span>
        <p className="m-0 text-body text-warn-ink">
          <strong>Timeout não é falha.</strong> Em pagamento, um timeout
          significa "não sei o que aconteceu". A cobrança pode ter passado.
          Antes de tentar de novo ou trocar de adquirente, consulte o status da
          transação com a mesma chave de idempotência.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full border-collapse text-left">
          <thead className="bg-sunken text-micro font-semibold tracking-wider text-ink-3 uppercase">
            <tr>
              <th className="px-3.5 py-2 font-semibold">Nesta demo</th>
              <th className="px-3.5 py-2 font-semibold">Em pagamentos</th>
              <th className="px-3.5 py-2 font-semibold">Como fica</th>
            </tr>
          </thead>
          <tbody>
            {PAY_PATTERNS.map(([pattern, tag, title, body], i) => (
              <tr
                key={pattern}
                style={{ animationDelay: `${i * 45}ms` }}
                className="animate-slide-in border-t border-divider align-top"
              >
                <td className="px-3.5 py-3 text-body font-semibold whitespace-nowrap">
                  {pattern}
                </td>
                <td className="px-3.5 py-3">
                  <Chip tone={PAY_TAG[tag][1]}>{PAY_TAG[tag][0]}</Chip>
                </td>
                <td className="px-3.5 py-3">
                  <span className="block text-body font-medium">{title}</span>
                  <span className="block text-xs leading-5 text-ink-3">
                    {body}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const BEYOND = [
  [
    "Idempotência",
    "Toda operação que escreve leva uma chave única. Repetir a chamada devolve o mesmo resultado, nunca uma segunda cobrança.",
  ],
  [
    "Retry com backoff e jitter",
    "Tentar de novo com espera crescente e aleatória, para não derrubar de vez um serviço que está se recuperando.",
  ],
  [
    "Bulkhead",
    "Pools de conexão separados por dependência: um provedor lento não consome os recursos dos outros.",
  ],
  [
    "Fila e outbox",
    "O que não precisa ser síncrono vai para uma fila, e a intenção é gravada antes da chamada para nada se perder.",
  ],
  [
    "Observabilidade e alertas",
    "Métricas por provedor, alerta quando um circuito abre e tracing ponta a ponta de cada transação.",
  ],
  [
    "Conciliação",
    "Um processo compara o que você registrou com o que o adquirente ou banco processou e corrige divergências.",
  ],
  [
    "Fallback de negócio",
    "O que fazer com o antifraude fora do ar (aprovar abaixo de um valor, revisar acima) é decisão de produto e risco, não só de engenharia.",
  ],
  [
    "Testes de caos",
    "Injetar falhas de propósito, como esta demo faz, em ambientes controlados, para descobrir o ponto fraco antes do cliente.",
  ],
];

export function AboutBeyond() {
  return (
    <div className="flex flex-col gap-4.5">
      <Intro title="O que sistemas críticos somam a isso">
        A demo roda no navegador e cobre a decisão de cada chamada. Em produção,
        com dinheiro, saúde ou logística em jogo, essas peças vêm junto.
      </Intro>
      <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
        {BEYOND.map(([title, body], i) => (
          <li
            key={title}
            style={{ animationDelay: `${i * 40}ms` }}
            className="flex animate-rise gap-3 rounded-xl border border-line px-4 py-3.5"
          >
            <span
              aria-hidden="true"
              className="flex size-6.5 shrink-0 items-center justify-center rounded-md bg-accent-soft font-mono text-xs font-medium text-accent-ink"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{title}</span>
              <span className="text-xs leading-5 text-ink-3">{body}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
