import { PROVIDER_TEXT } from "@/components/ui";
import type { ProviderId } from "@/lib/validation/cep";

const W = 240;
const H = 36;

/** Latência das últimas respostas bem-sucedidas (mais recente à direita). */
export function Sparkline({
  id,
  samples,
}: {
  id: ProviderId;
  samples: number[];
}) {
  if (samples.length < 2) {
    return (
      <div className="flex h-9 items-center justify-center rounded-md border border-dashed border-line text-xs text-faint">
        latência aparece após 2 respostas
      </div>
    );
  }
  const max = Math.max(...samples);
  const min = Math.min(...samples);
  const span = Math.max(1, max - min);
  const step = W / (samples.length - 1);
  const points = samples.map(
    (v, i) =>
      `${(i * step).toFixed(1)},${(H - 3 - ((v - min) / span) * (H - 6)).toFixed(1)}`,
  );
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={`h-9 w-full ${PROVIDER_TEXT[id]}`}
      role="img"
      aria-label={`Latência: mínima ${Math.round(min)} ms, máxima ${Math.round(max)} ms em ${samples.length} respostas`}
    >
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
