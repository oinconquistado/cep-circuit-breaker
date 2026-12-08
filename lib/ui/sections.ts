import type { ReactNode } from "react";

/** Abas dos modais de conteúdo. Fica fora do módulo cliente para o servidor poder usar. */
export const HELP_TABS = [
  "overview",
  "states",
  "strategies",
  "contract",
  "errors",
] as const;
export type HelpTab = (typeof HELP_TABS)[number];

export const ABOUT_TABS = ["what", "uses", "pay", "beyond"] as const;
export type AboutTab = (typeof ABOUT_TABS)[number];

export type Section<T extends string> = {
  id: T;
  label: string;
  sub?: string;
  content: ReactNode;
};
