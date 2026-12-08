import { CepApp } from "@/components/app/cep-app";
import {
  AboutBeyond,
  AboutPay,
  AboutUses,
  AboutWhat,
} from "@/components/content/about-content";
import {
  HelpContract,
  HelpErrors,
  HelpOverview,
  HelpStates,
  HelpStrategies,
} from "@/components/content/help-content";

import {
  ABOUT_TABS,
  type AboutTab,
  HELP_TABS,
  type HelpTab,
  type Section,
} from "@/lib/ui/sections";

// A página inteira é pré-renderizada; o app interativo hidrata no navegador.
export const ensureStatic = "navigation";

const REPO_URL = "https://github.com/oinconquistado/cep-circuit-breaker";

const HELP: Record<HelpTab, Omit<Section<HelpTab>, "id">> = {
  overview: { label: "Visão geral", content: <HelpOverview /> },
  states: { label: "Estados do circuito", content: <HelpStates /> },
  strategies: {
    label: "Estratégias de roteamento",
    content: <HelpStrategies />,
  },
  contract: { label: "Padronização das respostas", content: <HelpContract /> },
  errors: { label: "Catálogo de erros", content: <HelpErrors /> },
};

const ABOUT: Record<AboutTab, Omit<Section<AboutTab>, "id">> = {
  what: {
    label: "O que simula",
    sub: "Falhas, defesas e o que observar",
    content: <AboutWhat />,
  },
  uses: {
    label: "Aplicações reais",
    sub: "Checkout, frete, notificações e mais",
    content: <AboutUses />,
  },
  pay: {
    label: "Sistemas de pagamento",
    sub: "Quando repetir uma chamada custa caro",
    content: <AboutPay />,
  },
  beyond: {
    label: "Além da demo",
    sub: "O que produção crítica acrescenta",
    content: <AboutBeyond />,
  },
};

export default function Page() {
  return (
    <CepApp
      repoUrl={REPO_URL}
      help={HELP_TABS.map((id) => ({ id, ...HELP[id] }))}
      about={ABOUT_TABS.map((id) => ({ id, ...ABOUT[id] }))}
    />
  );
}
