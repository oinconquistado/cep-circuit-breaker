# AGENTS.md — Project Knowledge Base

> Decisions, data contracts and system knowledge — what the system is and why it is that way.
> The rules of how to work (workflow, gates, deploy checklists) live in `CLAUDE.md`.
> A shipped change updates the section it touches here in the same commit; a number written
> here is read as truth by the next session.

## Stack

| Área | Escolha | Regra |
|---|---|---|
| Framework | Next.js (App Router) + React + TypeScript | Componentes de servidor por padrão |
| Estilo | Tailwind CSS v4 + Lightning CSS | Tokens em CSS (`@theme`), sem `tailwind.config.js` |
| Ícones | Tabler Icons (`@tabler/icons-react`) | Um ícone por import, nunca o barrel inteiro; tamanhos em `ICON_SIZES` |
| Lint e formatação | Biome | Substitui ESLint e Prettier; uma única configuração (`biome.json`) |
| Deploy | Vercel CLI | Produção só a partir de `main` |
| Gerenciador de pacotes | O do lockfile presente | Não troque de gerenciador no meio do projeto |

## Produto e decisões deste projeto

`cep-circuit-breaker`: cliente de CEP multi-provedor com circuit breaker, failover, rate limiting e observabilidade, feito para o portfólio. O nome foi trocado em 2026-12-08 (antes `circuit-breaker-simulator`), porque "simulator" soava pouco técnico e o navegador traduzia o nome como "simulador de disjuntor". Três APIs públicas de CEP (OpenCEP, ViaCEP, BrasilAPI v2) são consultadas **direto do navegador**, sem backend. Decisão de 2026-12-08: as três liberam CORS `*`, o que foi verificado com `curl -H Origin` em respostas 200 e 404.

- **Frontend-only substitui as regras de leitura no servidor.** As seções "Data fetching" e "Error handling" abaixo falam de Route Handlers e Server Actions, que aqui não existem. A página (`app/page.tsx`) é de servidor e estática (`ensureStatic = "navigation"`, com `cacheComponents`). O app é a única ilha cliente (`components/app/cep-app.tsx` e vizinhos). Os textos dos modais "Como funciona" e "Sobre" são componentes de servidor (`components/content/`) passados como props para a ilha: ficam sempre no HTML estático, e o modal só alterna qual seção aparece. Constantes que o servidor usa (abas dos modais) ficam em `lib/ui/sections.ts`, fora de módulos `"use client"`: exportar valor de um módulo cliente vira referência no servidor e quebra o prerender.

- **Layout de 2026-12-08, portado do artefato de design "CEP Circuit Breaker".** App em tela cheia com três colunas (provedores | busca, resultado e log | métricas, resiliência e "Entenda") e modais (Resiliência, provedor, Sobre, Como funciona). A tela cheia só vale com a variante `app:` (largura ≥ 1100 px **e** altura ≥ 760 px); abaixo disso as colunas empilham e a página rola. Fontes: Inter e JetBrains Mono via `next/font`. Faixas dos sliders vêm do design: falhas 1–10, cooldown 5–60 s, timeout 500–10 000 ms, cota e limite 1–20/min. "Restaurar tudo" = `resetAll()` + `updateSettings(DEFAULT_SETTINGS)`.
- **Animações (refinadas em 2026-12-08 a partir da segunda versão do artefato).** Keyframes ficam em `@theme` (`animate-*`) e animam só `transform`, `opacity`, `clip-path` e a sombra do ponto pulsante. Painéis entram com `animate-rise` escalonado (cards de provedor a cada 70 ms), tentativas e linhas de tabela com `animate-slide-in`, barras de latência com `animate-grow-x`. O estado do circuito é um ponto que pulsa (`animate-pulse-ring`; mais rápido quando aberto). Utilitários de hover em `globals.css`: `shine` (botão Buscar), `hover-spin` (reiniciar) e `hover-nudge` (setas do "Entenda"); todo botão habilitado escurece no hover e afunda no clique. Linhas do log só animam se nasceram há menos de `FRESH_MS` (trocar aba ou filtro não faz tudo piscar). Modais ficam sempre montados, `inert` quando fechados, e entram/saem por transição. `prefers-reduced-motion` zera durações globalmente.
- **Ícones do design, mapeados para Tabler.** Logo e estado fechado `IconCircuitSwitchClosed`; aberto `IconCircuitSwitchOpen`; meio-aberto `IconCircleDashed`; "Abrir circuito" `IconPlugConnectedX`; recursos: cota `IconGauge`, failover `IconArrowsShuffle`, timeout `IconClock`, limite do servidor `IconServerBolt`. Os mapas ficam junto do componente que os usa (`FEATURE_ICONS`, `HELP_ICONS`, `ABOUT_ICONS`, `USE_CASE_ICONS`). Tamanhos só via `ICON_SIZES` (14 e 16 px) em `components/icon.tsx`.
- **README tem duas capturas** (`docs/screenshot.png` e `docs/screenshot-dark.png`, 1440×900 @2x, com movimento reduzido; a escura usa `colorScheme: "dark"` no contexto do Playwright): OpenCEP fora do ar, circuito aberto e failover para o ViaCEP. Há também `docs/demo.gif` (~30 s, termina alternando o tema; 800 px, 10 fps, 96 cores, ~6 MB; o GitHub exibe GIF até 10 MB), gravado com `recordVideo` do Playwright contra o build local e convertido com ffmpeg em duas passadas (`palettegen` + `paletteuse`). Mudança visual grande refaz a captura e o GIF no mesmo commit.
- **Uma requisição só sai de uma ação do usuário.** Não há carga inicial em `useEffect`. O tráfego automático mora no `CepClient` (`startTraffic`/`stopTraffic`), não em efeitos do React, e tem teto porque as APIs são públicas e gratuitas:
  - Rajada: `BURST_SIZE` = 10 buscas sequenciais, sem pausa.
  - Contínuo: até `CONTINUOUS_MAX` = 30 buscas, uma a cada 1,5 s. Quando uma busca falha inteira, o intervalo dobra até 12 s (backoff, conforme "Tarefas periódicas recuam").
- **Toda chamada de rede passa por um único wrapper,** `lib/http/fetch-json.ts`.
  - Usa `cache: "no-store"`, porque o cache do navegador falsificaria a latência.
  - Não envia header customizado, o que evita o preflight de CORS.
  - Um timeout (`AbortSignal.timeout`) conta como falha. Um cancelamento feito pelo próprio app, na corrida, vira `aborted` e não conta.
- **As falhas simuladas moram no wrapper e nunca tocam a rede.** "Lento" espera até o timeout disparar, qualquer que seja o timeout configurado (sem timeout, até o teto de 30 s). Os modos são `down`, `slow`, `http_500`, `rate_limited`, `malformed` e `flaky`. O log e a timeline marcam essas chamadas como "simulado".
- **O núcleo não usa React e recebe o relógio injetado.**
  - Ele fica em `lib/resilience/` (circuit breaker, janela deslizante e latência) e em `lib/cep/client.ts` (o orquestrador). A UI assina o estado via `useSyncExternalStore`.
  - Nada no snapshot inicial pode ler o relógio, senão o prerender falha.
  - Incidente no primeiro build: `SlidingWindowLimiter.prune` lia `Date.now()` mesmo sem nenhuma requisição registrada.
- **Circuit breaker:**
  - Padrões: 3 falhas seguidas abrem o circuito, o cooldown é de 15 s, e o estado meio-aberto admite exatamente uma sonda.
  - Contam como falha: `timeout`, `unreachable`, `http_error` (5xx), `rate_limited` (429) e `malformed_response`.
  - Não contam: `not_found`, `aborted`, `circuit_open` e `quota_exhausted` (ver `ERROR_CATALOG[code].tripsBreaker`).
- **"Não encontrado" não interrompe a busca.** As bases divergem: em 2026-12-08, `99999-999` não existia no ViaCEP, mas existia no OpenCEP e na BrasilAPI. Por isso o failover confirma no próximo provedor, e o resultado final só é `not_found` se nenhum provedor encontrar o CEP.
- **Dois limites por provedor, ambos em janela deslizante de 60 s.** Padrões de 2026-12-08: cota local 6/min e limite do servidor 8/min.
  - A **cota local** é a nossa proteção: ela pula o provedor antes de chegar ao limite.
  - O **limite do servidor** é simulado: acima dele, a chamada recebe um 429 sem tocar a rede.
  - A cota local precisa ficar abaixo do limite do servidor. Assim, a rajada de 10 buscas com proteção nunca toma 429, e sem a cota local toma 2. Se mudar um dos padrões, mantenha essa relação.
  - "Esgotar cota" e "Esgotar limite" (`SlidingWindowLimiter.fill`) ocupam a janela inteira sem fazer chamadas.
- **Recursos liga/desliga** (`Features` em `lib/cep/client.ts`): `circuitBreaker`, `localQuota`, `failover`, `timeout` e `serverLimit`, todos ligados por padrão.
  - Com o breaker desligado, as falhas não são contadas e o provedor quebrado continua recebendo chamadas. Ao religar, o breaker recomeça do zero.
  - Com o failover desligado, a busca sequencial para no primeiro provedor, mesmo que ele falhe. Não afeta `race` nem `compare`.
  - Com o timeout desligado, a chamada usa o teto de 30 s (`NO_TIMEOUT_CEILING_MS`).
- **Console ao vivo.** Cada chamada vira uma `RequestEntry` que nasce `pending`, é trocada por `done` quando a resposta chega, ou nasce `blocked` quando o circuito ou a cota a evitam.
  - A entrada guarda status, latência, bytes, um preview do corpo e as marcas "simulado", "rede real" e "sonda".
  - As decisões ficam em `LogEvent`. A tela guarda as últimas 150 de cada tipo.
  - Os contadores por provedor (`Counters`) somam chamadas reais, simuladas, OK, falhas, não encontrado, bloqueadas pelo circuito, bloqueadas pela cota e 429 do servidor.
- **Estratégias:**
  - `failover`: segue uma ordem fixa de prioridade.
  - `round_robin`: alterna o primeiro provedor a cada busca.
  - `fastest`: ordena pela EWMA de latência; provedor ainda sem medida vai primeiro.
  - `race`: dispara nos três e cancela os perdedores.
  - `compare`: dispara nos três e espera todos.
- **A BrasilAPI é um agregador.** O campo `service` (ex.: `open-cep`) vai para `Address.source.upstream` e aparece na tela, porque os provedores não são independentes.

## Implementation Patterns

### Branch and release model

Um único branch de longa duração: **`main`**. Produção é o que está em `main` depois de um deploy de produção; não existe branch de homologação.

- **One branch, one deploy path.** Mudanças entram em `main` e vão a produção só por `vercel --prod`, depois de `biome ci` e `build` passarem localmente. Branches de feature só com pedido explícito, porque uma branch parada guarda trabalho que ninguém revisa e cria uma segunda versão do que está no ar.
- **Preview is a deploy, not a branch.** `vercel` (sem `--prod`) gera uma URL de preview para validar a mudança antes de promovê-la. Preview nunca recebe segredos de produção.
- **Commits small enough to revert.** Uma decisão por commit em `main`; um revert precisa desfazer uma decisão inteira, não metade dela.

### Lint and format with Biome

Biome é a única ferramenta de lint e formatação. Não se adiciona ESLint nem Prettier em paralelo, porque duas ferramentas discordando sobre a mesma linha geram um diff a cada commit.

- **Uma configuração, na raiz.** `biome.json` define formatação, regras de lint e organização de imports. Não existe `.eslintrc` nem `.prettierrc` no repositório.
- **Os comandos são três:** `biome check --write .` localmente (formata, corrige e organiza imports), `biome check .` para ver os problemas sem alterar nada, e `biome ci .` no pipeline e antes de todo deploy. O `ci` falha em qualquer diferença de formatação, então ele é a barreira que impede código fora do padrão em `main`.
- **Suprimir uma regra exige justificativa no mesmo comentário.** Um `// biome-ignore lint/suspicious/noExplicitAny: <motivo>` sem motivo é recusado na revisão. Uma supressão sem motivo esconde o problema que a regra apontava.
- **Tailwind e CSS passam pelo Biome.** Mantenha `css.parser.tailwindDirectives` ativo no `biome.json` para que `@theme`, `@apply` e `@utility` não sejam lidos como erro de sintaxe. Confirme a chave na versão do Biome instalada, porque ela muda entre versões.
- Guarda: o script `"ci": "biome ci ."` roda antes de `build` no fluxo de deploy. Se o `biome ci` falhar, o deploy não acontece.

### Styling with Tailwind CSS v4

- **Configuração no CSS, não em JavaScript.** Tokens de cor, tipografia, espaçamento e raio ficam em um bloco `@theme` no arquivo CSS global. Não existe `tailwind.config.js` no projeto, porque o v4 lê a configuração do próprio CSS.
- **Tailwind v4 usa Lightning CSS** para transformar e minificar o CSS. Não configure PostCSS com autoprefixer ou cssnano separados: o Lightning CSS já cobre prefixos e minificação. `@tailwindcss/postcss` ou o plugin do Vite/Next é a única peça de integração necessária.
- **Claro e escuro, pelos mesmos tokens (decisão de 2026-12-08, a pedido; paleta do artefato "Main-Escuro").** O `@theme` define os valores claros; `:root[data-theme="dark"]` (em `@layer base`, `globals.css`) redefine os mesmos `--color-*` e a `--shadow-modal`. Componente nenhum usa `dark:` para cor: um token novo nasce com os dois valores no mesmo commit. A única variante `dark:` serve para mostrar sol ou lua no botão de tema.
  - O tema vive no atributo `data-theme` do `<html>`. `THEME_INIT_SCRIPT` (`lib/ui/theme.ts`) roda no `<head>` antes da pintura: usa a escolha salva em `localStorage["theme"]` ou, sem escolha, `prefers-color-scheme`. O `<html>` tem `suppressHydrationWarning` por isso. `ThemeToggle` observa o atributo com `useSyncExternalStore` + `MutationObserver`; o servidor não conhece o tema, então o ícone vem do CSS.
  - Texto sobre fundo de destaque usa `text-on-accent`, não `text-surface` (no escuro a superfície é escura). Links usam `text-link`/`hover:text-link-hover`; o botão do interruptor usa `bg-knob`.
  - Troca de tema: `transition: background 0.3s ease-in-out` em todo elemento (pedido do usuário), na camada base, para que os `transition-*` dos componentes continuem valendo onde existem. `transition-overlay` inclui `background-color` para os modais acompanharem.
- **Nada de valores arbitrários espalhados.** Um `w-[347px]` ou um `#3b82f6` solto no componente é um token que não existe no tema. Se um valor se repete, ele vira token em `@theme`.
- **Classes em um só lugar por componente.** Se uma combinação de classes se repete em três ou mais lugares, extraia um componente, não um `@apply` que esconde o que está sendo aplicado.

### Icons with Tabler

- **Importe cada ícone individualmente.** `import { IconSearch } from "@tabler/icons-react";` é o padrão. O barrel completo infla o bundle, e o tree-shaking nem sempre o remove a tempo.
- **Ícone decorativo é escondido de leitores de tela.** Passe `aria-hidden="true"` quando o texto ao lado já descreve a ação. Um botão só com ícone precisa de `aria-label` no próprio botão, porque o ícone não tem nome para o leitor de tela.
- **Tamanho e espessura por token.** Use um tamanho padrão (por exemplo 20 px) e uma espessura de traço fixa, definidos em um único componente de ícone ou em constantes. Não misture espessuras na mesma tela.
- **Ícone não carrega significado sozinho.** Um ícone de lixeira sem rótulo ou tooltip, em uma ação destrutiva, é uma armadilha. Acompanhe ações destrutivas de texto.

### Rendering model: server first, client where it must be

Componentes são de servidor por padrão. Um componente só vira cliente quando precisa de estado, efeito ou evento do navegador.

- **`"use client"` no menor componente possível.** Marcar uma página inteira como cliente manda todo o seu código para o bundle do navegador. Mantenha a página como servidor e extraia só a parte interativa.
- **Nada de `window`, `localStorage` ou `Date.now()` no corpo de render de um componente que também roda no servidor.** Isso gera divergência de hidratação. Leia esses valores em `useEffect` ou passe-os como props a partir do servidor.
- **Modo de cache explícito por rota** (estático, `revalidate` ou dinâmico). Não deixe o Next decidir pelo uso de `cookies()` ou `headers()`, porque uma página estática que virou dinâmica por acidente paga renderização a cada visita.
- **Conteúdo que precisa ser indexável é renderizado no servidor.** Não depende de um fetch feito no cliente depois que a página carrega.

### Data fetching and mutations

Toda chamada de API, de leitura ou escrita, é deduplicada e não entra em loop.

- **Leitura no servidor quando possível** (Server Components, `fetch` com `cache` ou `revalidate` explícito). Quando a leitura precisa estar no cliente, use uma biblioteca de cache com chave estável, para que duas telas pedindo o mesmo dado façam uma requisição só.
- **Escrita por Server Action ou Route Handler.** Uma ação que pode ser disparada duas vezes (pagar, enviar, confirmar) precisa de trava: desabilite o botão enquanto a ação está pendente e trate a segunda chamada no servidor quando a operação não for repetível.
- **`useEffect` não é lugar de carga inicial.** Ele roda a cada mudança de dependência e é a causa mais comum de loops de requisição.
- **Atualize o estado local com o resultado da escrita**, em vez de refazer a leitura inteira. Um refetch a cada escrita pode virar ciclo quando a leitura dispara um efeito que escreve de novo.
- **Revalide depois de escrever.** Depois de uma Server Action que altera dados mostrados em outra rota, chame `revalidatePath` ou `revalidateTag` explicitamente.

### Input validation

- **Um schema, usado nas duas pontas.** Os schemas (Zod, por exemplo) vivem em `lib/validation/`. Route Handlers, Server Actions e formulários importam o mesmo schema. Duas cópias de uma mesma regra divergem.
- **O servidor é a autoridade.** Permissão, transição de status e regra de negócio são validadas no servidor. A validação no cliente existe para poupar uma viagem, não para ser confiada.
- **Normalize antes de validar** (trim, colapsar espaços). `""`, `"   "` e `null` precisam ter o mesmo veredito.
- **Allowlist, não blocklist.** Um `{...body}` no update aceita um campo novo sem decisão de ninguém. O schema lista o que é aceito e rejeita o resto.
- **A recusa aponta para o campo.** Quando o servidor recusa um campo, a resposta traz o nome dele, para o formulário marcar o campo certo.
- **Um campo só fala depois de ser tocado.** Um campo que o usuário nunca editou fica em silêncio. Depois de editado, a mensagem aparece quando ele sai do campo ou pausa, e some enquanto ele edita.

### Error handling

Uma falha tem três públicos: o usuário precisa de uma frase que possa agir sobre ela, o suporte precisa achar o evento de um print, e o time precisa agrupar as ocorrências de uma mesma falha.

- **Um formato de erro para a API:** `{ error: <code>, field?: <name>, ref?: <id> }`. Não invente um formato novo por rota.
- **Código, não texto, decide o ramo.** Ramificar por `message.includes(...)` quebra no dia em que a biblioteca reescrever a frase.
- **Nenhuma tela renderiza `error.message` ou `e.toString()`.** A frase vem de um catálogo com uma frase por código. Um código sem frase cai em uma frase genérica.
- **Uma recusa de domínio não é um incidente.** Um status inválido ou um campo recusado significa que o servidor funcionou. Não se reporta nada. Falha de transporte, de banco ou de resposta malformada é incidente.
- **Textos para o usuário no idioma do produto; códigos em inglês.** Códigos são tags e grupos de log.
- **Sentry, se usado, não recebe dados pessoais.** Configure `beforeSend` para remover e-mail, documento, token e cabeçalho `Authorization`. Anexe só o id do usuário, e limpe-o no logout (`Sentry.setUser(null)`), senão o próximo usuário do mesmo dispositivo herda a atribuição.

### Unreachable server (transport failures)

"O servidor recusou" e "o servidor nunca foi alcançado" precisam ser lidos de forma diferente pelo usuário. A detecção fica em **um único ponto**, nunca na lógica de cada feature.

- **Um wrapper de `fetch` compartilhado.** Chamadas às próprias APIs e ao provedor de dados passam por ele. Um `fetch` direto fora do wrapper tem falhas invisíveis.
- **Uma resposta é prova de que o servidor respondeu.** Um 500 não é "offline". Um cancelamento feito pelo próprio componente (`AbortError`) também não.
- **O erro é relançado intacto.** O aviso de indisponibilidade é aditivo; cada `catch` mantém a própria mensagem.
- **Tarefas periódicas recuam após falhas de conexão.** Não martele um servidor que está fora.

### Environment variables and secrets

- **`NEXT_PUBLIC_` é público.** Qualquer variável com esse prefixo vai para o bundle do navegador. Nunca use o prefixo em chave privada, service role, webhook secret ou token.
- **Segredos são lidos só no servidor** (Route Handlers, Server Actions, `middleware.ts`). Um módulo `lib/env.ts` valida as variáveis na inicialização e falha com o nome da variável faltando.
- **Nenhum valor de `.env` entra no git.** `.env*.local` e `.vercel/` ficam no `.gitignore`. Um `.env.example` com os nomes, sem valores, fica versionado.
- **Preview e produção têm valores diferentes.** Um preview com credencial de produção pode escrever dados reais. Configure as variáveis na Vercel por ambiente (Development, Preview, Production).

### Deploy with the Vercel CLI

O deploy é um passo explícito, feito a partir de `main`, nunca um efeito colateral de um push.

- **Primeira vez:** `vercel link` vincula o diretório ao projeto e cria `.vercel/`, que não é versionado.
- **Preview:** `vercel` publica uma URL de preview.
- **Produção:** `vercel --prod`, a partir de `main`, com a árvore de trabalho limpa e `biome ci .` e `build` verdes.
- **Deploy pré-compilado:** `vercel build` seguido de `vercel deploy --prebuilt --prod`. O artefato enviado é o que foi compilado localmente, sem recompilar na Vercel.
- **Variáveis:** `vercel env pull` baixa as variáveis de desenvolvimento para `.env.local`. Adicionar uma de produção é `vercel env add <NAME> production`, sem escrever o valor em arquivo versionado.
- **Depois do deploy de produção**, abra a rota alterada. Um build verde não garante que a página carrega.
- **Caminho escolhido (2026-12-08): só a CLI.** O Git integration da Vercel não está ligado, então um push no GitHub não publica. `vercel link` religa o integration automaticamente: depois de um link, rode `vercel git disconnect`. O fluxo é `pnpm verify` (biome ci, vitest, build e tsc; o tsc vem depois do build porque depende dos tipos de rota gerados, como `LayoutProps`), depois commit em `main`, `git push` e `pnpm dlx vercel --prod`.

### Testing constraints

- **Teste o que a mudança afeta.** Rode os arquivos relacionados a cada mudança e a suíte completa antes do deploy de produção.
- **Concorrência baixa em máquinas com pouca memória.** `maxWorkers: 1` no Vitest e `workers: 1` no Playwright evitam travamento.
- **Testes de ponta a ponta rodam contra preview ou local**, nunca contra produção, e não têm credenciais fixas no código.

## Data Contracts

### `Address` (contrato normalizado, `lib/validation/cep.ts`)

| Campo | Tipo | OpenCEP | ViaCEP | BrasilAPI v2 |
|---|---|---|---|---|
| `cep` | 8 dígitos | `cep` (com hífen) | `cep` (com hífen) | `cep` |
| `street` | `string \| null` | `logradouro` | `logradouro` | `street` |
| `complement` | `string \| null` | `complemento` | `complemento` | — |
| `neighborhood` | `string \| null` | `bairro` | `bairro` | `neighborhood` |
| `city` | `string` | `localidade` | `localidade` | `city` |
| `state` | UF | `uf` | `uf` | `state` |
| `stateName` | `string \| null` | `estado` (opcional) | `estado` | — |
| `ibgeCode` | `string \| null` | `ibge` | `ibge` | `ibge.city` |
| `ddd` | `string \| null` | — | `ddd` | — |
| `location` | `{latitude, longitude} \| null` | — | — | `location.coordinates` (string → número) |
| `source` | `{provider, upstream}` | `upstream: null` | `upstream: null` | `upstream: service` |

- **Texto vazio vira `null`.** Um campo só com espaços também vira `null`.
- **Cada provedor sinaliza "não encontrado" de um jeito:**
  - OpenCEP: `404 {"error":true}`.
  - ViaCEP: `200 {"erro":"true"}`. O parser aceita também o valor booleano.
  - BrasilAPI: `404` com `name` e `type`. O parser decide pelo status e pelo `type`, nunca pelo texto de `message`.
- **Um CEP malformado nunca é enviado.** O ViaCEP responde 400 **sem** cabeçalho CORS, e o navegador leria isso como rede caída.

### Regras gerais

- **Contratos de API versionados pelo schema.** Cada rota tem um schema de entrada e um de saída em `lib/validation/`. Mudar o formato de resposta é mudança de contrato e atualiza o schema e este arquivo no mesmo commit.
- **Campo novo não é aceito nem exposto por acidente.** Declare-o no schema de entrada (para ser escrito) e no de saída (para ser lido).
- **Dados sensíveis não saem do servidor.** Uma resposta devolve só os campos que a tela usa.
- **Datas em ISO 8601 UTC.** A conversão para o fuso do usuário acontece na exibição.
- **IDs são strings na API**, mesmo quando o banco usa inteiro. Isso evita perda de precisão em clientes JavaScript.

## External Integrations

| Serviço | Para quê | Observação |
|---|---|---|
| Vercel | Hospedagem, previews e produção | Projeto `cep-circuit-breaker` (antes `circuit-breaker-simulator`; o `.vercel/project.json` liga pelo ID, então a troca de nome não exige um novo link); produção em `https://cep-circuit-breaker.vercel.app` (domínio adicionado ao projeto; `circuit-breaker-simulator.vercel.app` é de terceiros). O domínio automático `circuit-breaker-simulator-three.vercel.app` foi removido em 2026-12-08, a pedido. Remover só o alias não basta: ele é domínio do projeto e volta no deploy seguinte. A remoção foi feita com `vercel api /v9/projects/cep-circuit-breaker/domains/<domínio> -X DELETE`. Deploy via CLI; sem variáveis de ambiente |
| GitHub | Código (`oinconquistado/cep-circuit-breaker`, público; o GitHub redireciona o nome antigo) | Sem Git integration da Vercel: push não publica |
| OpenCEP | Provedor de CEP | `https://opencep.com/v1/{cep}`, CORS `*` |
| ViaCEP | Provedor de CEP | `https://viacep.com.br/ws/{cep}/json/`, CORS `*` (exceto no 400) |
| BrasilAPI v2 | Provedor de CEP (agregador) | `https://brasilapi.com.br/api/cep/v2/{cep}`, CORS `*` |

- **Webhook é autenticado antes de qualquer escrita.** Compare o segredo em tempo constante (`timingSafeEqual`).
- **Chave privada de provedor é usada só no servidor.** O navegador recebe o resultado, não a chave.

## Environment Variables

| Variável | Escopo | Onde fica |
|---|---|---|
| — | — | Nenhuma variável hoje: as três APIs são públicas e sem chave |

- **Local:** `vercel env pull .env.local` cria o arquivo a partir do ambiente Development. Ele é ignorado pelo git.
- **Preview aponta para dados de teste**, não de produção. Para reproduzir um bug com dado real, use uma cópia anonimizada.
- **Mudar uma variável não redeploya.** Depois de alterar uma variável na Vercel, faça um novo deploy para ela valer.

## Seed Fixtures

- **Não há banco.** As fixtures são respostas reais das três APIs, capturadas em 2026-12-08 e coladas em `tests/providers.test.ts`.
- **Mudança de formato de um provedor atualiza dois arquivos no mesmo commit:** a fixture e o schema em `lib/validation/cep.ts`.

## Como manter este arquivo

- Uma seção nova nasce de uma decisão ou de um incidente. Registre a data, a medição ou o motivo junto da regra.
- Quando uma regra sai, remova a guarda correspondente no mesmo commit.
- Itens marcados com `<...>` são lacunas a preencher com os fatos reais do projeto.