# CEP Circuit Breaker

**Demo:** https://cep-circuit-breaker.vercel.app

![CEP Circuit Breaker no tema claro: o OpenCEP está fora do ar com o circuito aberto, a busca pula o provedor sem tocar a rede e o ViaCEP responde pelo failover](./docs/screenshot.png)

<details>
<summary>Tema escuro</summary>

![CEP Circuit Breaker no tema escuro, no mesmo cenário: OpenCEP com circuito aberto e failover para o ViaCEP](./docs/screenshot-dark.png)

</details>

Um laboratório de resiliência que roda inteiro no navegador. Três APIs públicas de CEP ([OpenCEP](https://opencep.com), [ViaCEP](https://viacep.com.br) e [BrasilAPI v2](https://brasilapi.com.br/docs#tag/CEP-V2)) fazem o papel de qualquer dependência externa. Elas respondem o mesmo dado com formatos, latências e limites diferentes.

Você provoca falhas, liga e desliga cada proteção e vê, chamada a chamada, o efeito no tempo de resposta, no número de chamadas e na mensagem que o usuário recebe.

Não há backend: as chamadas saem do navegador direto para as APIs, que liberam CORS. As falhas simuladas nunca tocam a rede.

### Em movimento

![Animação: uma busca real, o OpenCEP derrubado até o circuito abrir, o failover para o ViaCEP, o modal de resiliência com interruptores e cenários, e o modal "Sobre a simulação"](./docs/demo.gif)

Uma busca real, a resposta bruta ao lado do normalizado, o OpenCEP derrubado até o circuito abrir, o failover para o ViaCEP, o log de decisões, o modal de resiliência, o modal "Sobre a simulação" e, no fim, a troca para o tema escuro e de volta.

O tema segue o sistema operacional na primeira visita e lembra a escolha feita no botão sol/lua do cabeçalho.

## O que a ferramenta simula

### Falhas que você provoca

Cada provedor tem um seletor de falha. Há também cenários prontos que aplicam falhas nos três de uma vez, como "OpenCEP fora do ar", "Todos instáveis" e "Todos fora".

| Falha | O que acontece |
|---|---|
| Fora do ar | Conexão recusada ou DNS falhando. O `fetch` nem chega ao servidor |
| Lento | A resposta demora mais que o timeout e segura quem está esperando |
| Erro 500 | O servidor está no ar, mas não consegue atender |
| Limite 429 | O provedor recusa porque você passou da cota dele |
| Resposta corrompida | Chega um JSON que não bate com o schema esperado |
| Instável | Metade das chamadas falha, o caso mais difícil de diagnosticar |

### Defesas que você liga e desliga

| Defesa | O que faz |
|---|---|
| Circuit breaker | Depois de 3 falhas seguidas, para de chamar o provedor e falha na hora. Após o cooldown, uma única sonda testa a volta |
| Failover | Se um provedor falha, tenta o próximo da lista |
| Timeout | Limita quanto tempo uma chamada pode custar |
| Cota local | Conta as próprias chamadas e pula o provedor antes de estourar o limite dele |
| Limite do servidor (simulado) | Cada API aceita N chamadas por minuto; acima disso devolve 429 |

Os limites (falhas para abrir, cooldown, timeout, cota e limite do servidor) são ajustáveis.

### Estratégias de roteamento

- **Failover:** segue uma ordem fixa de prioridade.
- **Round-robin:** alterna o primeiro provedor a cada busca, para espalhar o consumo de cota.
- **Mais rápido:** ordena os provedores pela média móvel de latência (EWMA).
- **Corrida:** dispara nos três e cancela os perdedores.
- **Comparar:** dispara nos três e espera todos, para comparar latência e parse.

### O que observar

- **Log ao vivo:** requisições (URL, status, latência, corpo) e decisões (circuito, cota, failover), com filtro por provedor e pausa.
- **Métricas:** latência média, chamadas reais, simuladas, evitadas e 429 do servidor.
- **Cards dos provedores:** estado do circuito, latência (última, EWMA, p95) e uma sparkline.
- **Resposta bruta ao lado do normalizado:** os três formatos viram um único contrato, `Address`. O resto do app nunca sabe de qual API o dado veio.
- **Mensagem por código:** a pessoa usando o app vê uma frase do catálogo; o time vê o código técnico.
- **Tráfego automático:** uma rajada de 10 buscas, ou tráfego contínuo que recua (backoff) quando tudo falha.

### Um roteiro para experimentar

1. Abra "Resiliência", clique em "Sem proteção" e deixe o ViaCEP lento. Cada busca espera o provedor travado.
2. Ligue tudo de novo e repita. O timeout corta a espera, o failover troca de provedor e o circuito para de insistir.
3. Compare a latência média e as chamadas evitadas antes e depois.

## Casos de uso

Os padrões não são específicos de CEP. Eles valem para qualquer tela que dependa de um serviço de terceiro.

- **Checkout e cadastro:** o endereço preenche pelo CEP mesmo com uma API fora. Se todas caírem, o formulário libera a digitação manual em vez de travar a compra.
- **Cálculo de frete:** cotações em várias transportadoras ao mesmo tempo. A mais lenta não pode segurar a página.
- **Notificações:** SMS, e-mail e push com provedor reserva. Um 429 vira troca de provedor ou fila, não mensagem perdida.
- **Dados cadastrais e crédito:** bureaus diferentes devolvem formatos diferentes. Um contrato único deixa trocar de fornecedor sem mexer nas regras de negócio.
- **Mapas e geocodificação:** a cota por provedor evita estourar a fatura ou ser bloqueado no meio do mês.
- **Microsserviços internos:** o mesmo circuit breaker entre serviços do próprio sistema evita que uma falha derrube tudo em cascata.
- **Pagamentos, com cuidado:** circuit breaker e cota local se aplicam direto. Failover e retry só com chave de idempotência, porque um timeout em cobrança significa "não sei o que aconteceu", não "falhou". A corrida nunca serve para cobrar. O modal "Sobre a simulação" detalha cada padrão nesse contexto.

## Rodar localmente

```bash
pnpm install
pnpm dev
```

## Verificar

```bash
pnpm verify   # biome ci + vitest + next build + tsc
```

## Estrutura

| Caminho | O que é |
|---|---|
| `lib/resilience/` | Circuit breaker, rate limiter e latência. TypeScript puro, com o relógio injetado |
| `lib/cep/providers.ts` | Um adaptador por API, cada um com o próprio jeito de dizer "não encontrado" |
| `lib/cep/client.ts` | Orquestrador: aplica a estratégia, o circuito, a cota e o log |
| `lib/http/fetch-json.ts` | Único ponto de saída para a rede: timeout, classificação do erro e simulação de falhas |
| `lib/validation/cep.ts` | Schemas Zod das respostas brutas e do contrato `Address` |
| `lib/errors/catalog.ts` | Códigos de erro e as frases para o usuário |
| `components/app/` | A ilha cliente: o app em tela cheia e os modais |
| `components/content/` | Textos dos modais, renderizados no servidor |
| `lib/ui/theme.ts` | Tema claro/escuro: script que aplica o tema antes da pintura |
| `docs/` | As capturas (clara e escura) e o GIF deste README |

Feito com Next.js, React, Tailwind CSS v4, Zod e Tabler Icons. As decisões de arquitetura estão em [`AGENTS.md`](./AGENTS.md).
