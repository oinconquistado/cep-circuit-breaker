import type { ProviderState, Totals } from "@/lib/cep/client";

/** Números gerais da sessão: o que o usuário recebeu e quanto a proteção poupou. */
export function StatsBar({
  totals,
  providers,
  inFlight,
}: {
  totals: Totals;
  providers: ProviderState[];
  inFlight: number;
}) {
  const sum = (pick: (p: ProviderState) => number) =>
    providers.reduce((acc, p) => acc + pick(p), 0);
  const network = sum((p) => p.counters.network);
  const simulated = sum((p) => p.counters.simulated);
  const avoided = sum(
    (p) => p.counters.blockedByCircuit + p.counters.blockedByQuota,
  );
  const rejected = sum((p) => p.counters.serverRejected);
  const answered = totals.found + totals.notFound;

  const stats = [
    {
      label: "Buscas",
      value: totals.lookups,
      hint: `${inFlight} em andamento`,
    },
    {
      label: "Respondidas",
      value:
        totals.lookups === 0
          ? "—"
          : `${Math.round((answered / totals.lookups) * 100)}%`,
      hint: `${totals.failed} sem resposta`,
      tone: totals.failed > 0 ? "text-bad" : "",
    },
    {
      label: "Latência média",
      value: totals.avgLookupMs === null ? "—" : `${totals.avgLookupMs} ms`,
      hint: "por busca, com failover",
    },
    { label: "Chamadas reais", value: network, hint: "saíram para a API" },
    { label: "Simuladas", value: simulated, hint: "não tocaram a rede" },
    {
      label: "Evitadas",
      value: avoided,
      hint: "circuito aberto ou sem cota",
      tone: avoided > 0 ? "text-ok" : "",
    },
    {
      label: "429 do servidor",
      value: rejected,
      hint: "limite simulado estourado",
      tone: rejected > 0 ? "text-bad" : "",
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4 lg:grid-cols-7">
      {stats.map((stat) => (
        <div key={stat.label} className="flex flex-col bg-surface px-4 py-3">
          <dt className="text-xs text-muted">{stat.label}</dt>
          <dd
            className={`font-mono text-xl font-semibold ${stat.tone ?? ""}`}
            aria-live="polite"
          >
            {stat.value}
          </dd>
          <dd className="text-xs text-faint">{stat.hint}</dd>
        </div>
      ))}
    </dl>
  );
}
