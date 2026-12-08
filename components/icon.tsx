import type { Icon as TablerIcon } from "@tabler/icons-react";

/** Tamanhos e traço únicos para todos os ícones do app. */
export const ICON_SIZES = { sm: 14, md: 16 } as const;
export const ICON_STROKE = 1.75;

export function Icon({
  as: Component,
  size = "md",
  className,
}: {
  as: TablerIcon;
  size?: keyof typeof ICON_SIZES;
  className?: string;
}) {
  return (
    <Component
      size={ICON_SIZES[size]}
      stroke={ICON_STROKE}
      aria-hidden="true"
      className={className}
    />
  );
}
