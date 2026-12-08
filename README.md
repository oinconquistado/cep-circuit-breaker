# CEP Circuit Breaker

**Demo:** https://cep-circuit-breaker.vercel.app

Este projeto implementa circuit breaker, failover, rate limiting e normalização de respostas num cliente multi-provedor e mostra, de forma interativa, como um app lida com serviços externos instáveis. Ele consulta três APIs públicas de CEP: [OpenCEP](https://opencep.com), [ViaCEP](https://viacep.com.br) e [BrasilAPI v2](https://brasilapi.com.br/docs#tag/CEP-V2).

Não há backend: as chamadas saem do navegador direto para as APIs, que liberam CORS.

## O que dá para ver

- **Circuit breaker** com três estados: fechado, aberto e meio-aberto. No meio-aberto passa uma única sonda.
- **Falhas simuladas** por provedor: fora do ar, lento (estoura o timeout), erro 500, erro 429, resposta corrompida ou instável. A falha simulada nunca toca a rede.
- **Estratégias de roteamento:** failover, round-robin, mais rápido (EWMA de latência), corrida (cancela os perdedores) e comparação.
- **Liga/desliga de cada proteção:** circuit breaker, cota local, failover, timeout e limite do servidor simulado. Dá para comparar a mesma rajada com e sem proteção.
- **Dois limites com contador:** a cota local (a nossa proteção) e o limite do servidor (simulado, devolve 429). Os dois têm botão para esgotar na hora.
- **Console ao vivo:** cada requisição aparece como pendente, depois com status, latência, bytes e o corpo da resposta. Uma segunda aba mostra as decisões do circuito, da cota e do failover. Dá para filtrar por provedor, pausar a visualização e limpar.
- **Tráfego automático:** rajada de 10 buscas, ou tráfego contínuo com recuo (backoff) quando tudo falha.
- **Contadores por provedor e da sessão:** chamadas reais, simuladas, evitadas, 429, sucesso e latência média.
- **Latência por provedor:** última, EWMA, p95, taxa de sucesso e sparkline.
- **Parse visível:** a resposta bruta de cada API fica ao lado do contrato normalizado `Address`.
- **Erros por código.** A pessoa usando o app vê uma frase do catálogo, e o time vê o código técnico.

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

As decisões de arquitetura estão em [`AGENTS.md`](./AGENTS.md).
