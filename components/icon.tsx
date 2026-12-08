import type { Icon as TablerIcon } from "@tabler/icons-react";

/** Tamanho e traço únicos para todos os ícones do app. */
export const ICON_SIZE = 18;
export const ICON_STROKE = 1.75;

export function Icon({
  as: Component,
  className,
}: {
  as: TablerIcon;
  className?: string;
}) {
  return (
    <Component
      size={ICON_SIZE}
      stroke={ICON_STROKE}
      aria-hidden="true"
      className={className}
    />
  );
}
