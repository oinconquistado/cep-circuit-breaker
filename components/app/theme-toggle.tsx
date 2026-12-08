"use client";

import { IconMoon, IconSun } from "@tabler/icons-react";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icon";
import { THEME_STORAGE_KEY, type Theme } from "@/lib/ui/theme";

/** O tema vive no atributo `data-theme` do <html>; o React só o observa. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

const readTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export function ThemeToggle() {
  // No servidor o tema é desconhecido: o ícone certo vem do CSS (`dark:`), não do estado.
  const theme = useSyncExternalStore(subscribe, readTheme, () => null);
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      aria-label="Modo escuro"
      aria-pressed={theme === null ? undefined : isDark}
      title={isDark ? "Usar modo claro" : "Usar modo escuro"}
      onClick={() => {
        const next: Theme = readTheme() === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // Sem armazenamento (modo privado restrito): o tema vale só nesta visita.
        }
      }}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink transition-colors hover:bg-sunken hover-spin"
    >
      <span className="dark:hidden">
        <Icon as={IconMoon} />
      </span>
      <span className="hidden dark:inline">
        <Icon as={IconSun} />
      </span>
    </button>
  );
}
