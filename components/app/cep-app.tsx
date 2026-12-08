"use client";

import type { Icon as TablerIcon } from "@tabler/icons-react";
import {
  IconAdjustmentsHorizontal,
  IconAlertOctagon,
  IconBook,
  IconBrandGithub,
  IconCircuitSwitchClosed,
  IconCircuitSwitchOpen,
  IconCode,
  IconCreditCard,
  IconFlask,
  IconInfoCircle,
  IconLayoutGrid,
  IconRoute,
  IconShieldCheck,
} from "@tabler/icons-react";
import { type ReactNode, useId, useState } from "react";
import {
  LearnPanel,
  MetricsPanel,
  ResilienceSummary,
} from "@/components/app/aside-panels";
import { LogPanel } from "@/components/app/log-panel";
import { CloseButton, Modal, SideNav } from "@/components/app/modal";
import { ProviderCard } from "@/components/app/provider-card";
import { ProviderModal } from "@/components/app/provider-modal";
import { ResilienceModal } from "@/components/app/resilience-modal";
import { ResultPanel } from "@/components/app/result-panel";
import { SearchPanel } from "@/components/app/search-panel";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { Button, Chip } from "@/components/app/ui";
import { useCepClient, useNow } from "@/components/app/use-cep-client";
import { Icon } from "@/components/icon";
import { DEFAULT_SETTINGS, FEATURES } from "@/lib/cep/client";
import type { AboutTab, HelpTab, Section } from "@/lib/ui/sections";
import type { ProviderId } from "@/lib/validation/cep";

const HELP_ICONS: Record<HelpTab, TablerIcon> = {
  overview: IconInfoCircle,
  states: IconCircuitSwitchOpen,
  strategies: IconRoute,
  contract: IconCode,
  errors: IconAlertOctagon,
};

const ABOUT_ICONS: Record<AboutTab, TablerIcon> = {
  what: IconFlask,
  uses: IconLayoutGrid,
  pay: IconCreditCard,
  beyond: IconShieldCheck,
};

type ModalState =
  | { kind: "none" }
  | { kind: "res" }
  | { kind: "provider"; id: ProviderId }
  | { kind: "help"; tab: HelpTab }
  | { kind: "about"; tab: AboutTab };

type Props = {
  repoUrl: string;
  help: Section<HelpTab>[];
  about: Section<AboutTab>[];
};

/**
 * Ilha cliente da página: o app inteiro. Os textos dos modais "Como funciona" e
 * "Sobre" chegam prontos do servidor (props `help` e `about`) e ficam sempre no HTML.
 */
export function CepApp({ repoUrl, help, about }: Props) {
  const { client, snapshot } = useCepClient();
  const now = useNow(client);
  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  // O modal do provedor guarda o último aberto, para a saída animar com conteúdo.
  const [providerId, setProviderId] = useState<ProviderId>("opencep");
  const [helpTab, setHelpTab] = useState<HelpTab>("overview");
  const [aboutTab, setAboutTab] = useState<AboutTab>("what");
  const close = () => setModal({ kind: "none" });
  const helpTitle = useId();
  const aboutTitle = useId();

  const onCount = FEATURES.filter((f) => snapshot.features[f]).length;
  const live = new Set(
    snapshot.requests
      .filter((r) => r.state === "pending")
      .map((r) => r.provider),
  );
  const selected =
    snapshot.providers.find((p) => p.id === providerId) ??
    snapshot.providers[0];

  const openHelp = (tab: HelpTab) => {
    setHelpTab(tab);
    setModal({ kind: "help", tab });
  };
  const openAbout = (tab: AboutTab) => {
    setAboutTab(tab);
    setModal({ kind: "about", tab });
  };
  const openProvider = (id: ProviderId) => {
    setProviderId(id);
    setModal({ kind: "provider", id });
  };

  const run = (cep: string) => {
    void client.lookup(cep);
  };

  return (
    <div className="flex min-h-dvh flex-col app:h-dvh app:overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-line bg-surface px-4 py-2.5 app:h-14 app:flex-nowrap app:py-0">
        <span
          aria-hidden="true"
          className="flex size-7.5 shrink-0 items-center justify-center rounded-lg bg-ink text-surface"
        >
          <Icon as={IconCircuitSwitchClosed} />
        </span>
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m-0 text-base font-semibold whitespace-nowrap">
              <span translate="no">CEP Circuit Breaker</span>
            </h1>
            <Chip tone="accent">Resilience patterns</Chip>
            <Chip>100% no navegador</Chip>
          </div>
          <p className="m-0 truncate text-xs text-muted">
            Failover, rate limiting e observabilidade entre OpenCEP, ViaCEP e
            BrasilAPI
          </p>
        </div>
        <nav
          aria-label="Ações"
          className="flex flex-wrap items-center gap-1.5 app:ml-auto"
        >
          <Button onClick={() => openAbout(aboutTab)}>
            <Icon as={IconInfoCircle} size="sm" />
            Sobre a simulação
          </Button>
          <Button onClick={() => openHelp("overview")}>
            <Icon as={IconBook} size="sm" />
            Como funciona
          </Button>
          <Button onClick={() => setModal({ kind: "res" })}>
            <Icon as={IconAdjustmentsHorizontal} size="sm" />
            Resiliência
            <Chip
              tone={onCount === 5 ? "ok" : onCount === 0 ? "bad" : "neutral"}
            >
              <span key={onCount} className="inline-block animate-tick">
                {onCount}/5
              </span>
            </Chip>
          </Button>
          <ThemeToggle />
          <a
            href={repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-body font-medium text-link no-underline transition-colors hover:bg-accent-soft hover:text-link-hover"
          >
            <Icon as={IconBrandGithub} size="sm" />
            Código no GitHub
          </a>
        </nav>
      </header>

      <main className="grid flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-2 app:min-h-0 app:grid-app">
        <h2 className="sr-only">Simulador</h2>
        <div className="flex flex-col gap-3 lg:col-span-2 app:col-span-1 app:min-h-0">
          <div className="grid gap-3 lg:grid-cols-3 app:flex app:min-h-0 app:flex-1 app:flex-col">
            {snapshot.providers.map((state, index) => (
              <div
                key={state.id}
                style={{ animationDelay: `${index * 70}ms` }}
                className="flex animate-rise flex-col app:min-h-0 app:flex-1"
              >
                <ProviderCard
                  state={state}
                  features={snapshot.features}
                  now={now}
                  live={live.has(state.id)}
                  onOpen={() => openProvider(state.id)}
                  onFault={(fault) => client.setFault(state.id, fault)}
                  onTrip={() => client.tripCircuit(state.id)}
                  onReset={() => client.resetProvider(state.id)}
                />
              </div>
            ))}
          </div>
        </div>

        <div
          style={{ animationDelay: "60ms" }}
          className="flex min-w-0 animate-rise flex-col gap-3 lg:col-span-2 app:col-span-1 app:min-h-0"
        >
          <SearchPanel
            pending={snapshot.pending}
            traffic={snapshot.traffic}
            strategy={snapshot.strategy}
            onStrategy={(s) => client.setStrategy(s)}
            onLookup={run}
            onBurst={(cep) => void client.startTraffic(cep, "burst")}
            onContinuous={(cep) => void client.startTraffic(cep, "continuous")}
            onStop={() => client.stopTraffic()}
          />
          <ResultPanel result={snapshot.lastResult} />
          <LogPanel
            log={snapshot.log}
            requests={snapshot.requests}
            now={now}
            onClear={() => client.clearLogs()}
          />
        </div>

        <aside
          aria-label="Métricas e configuração"
          style={{ animationDelay: "120ms" }}
          className="flex animate-rise flex-col gap-3 lg:col-span-2 app:col-span-1 app:min-h-0 app:overflow-y-auto"
        >
          <MetricsPanel snapshot={snapshot} />
          <ResilienceSummary
            snapshot={snapshot}
            onConfigure={() => setModal({ kind: "res" })}
          />
          <LearnPanel
            topics={help
              .filter((s) => s.id !== "overview")
              .map((s) => ({
                id: s.id,
                label: s.label,
                icon: HELP_ICONS[s.id],
              }))}
            onPick={(id) => openHelp(id as HelpTab)}
          />
        </aside>
      </main>

      <ResilienceModal
        open={modal.kind === "res"}
        onClose={close}
        snapshot={snapshot}
        onFeature={(f, on) => client.setFeature(f, on)}
        onAllFeatures={(on) => client.setAllFeatures(on)}
        onScenario={(scenario) => {
          for (const [id, fault] of Object.entries(scenario.faults)) {
            client.setFault(id as ProviderId, fault);
          }
        }}
        onSettings={(patch) => client.updateSettings(patch)}
        onRestore={() => {
          client.resetAll();
          client.updateSettings(DEFAULT_SETTINGS);
        }}
      />

      <ProviderModal
        open={modal.kind === "provider"}
        onClose={close}
        state={selected}
        features={snapshot.features}
        now={now}
        onFault={(fault) => client.setFault(selected.id, fault)}
        onTrip={() => client.tripCircuit(selected.id)}
        onReset={() => client.resetProvider(selected.id)}
        onExhaustQuota={() => client.exhaustQuota(selected.id)}
        onExhaustServer={() => client.exhaustServerLimit(selected.id)}
      />

      <TabbedModal
        open={modal.kind === "help"}
        onClose={close}
        titleId={helpTitle}
        title="Como funciona"
        sections={help}
        icons={HELP_ICONS}
        current={helpTab}
        onPick={setHelpTab}
        width="lg"
      />

      <TabbedModal
        open={modal.kind === "about"}
        onClose={close}
        titleId={aboutTitle}
        eyebrow="Sobre a simulação"
        title="Por que isso importa fora da demo"
        sections={about}
        icons={ABOUT_ICONS}
        tiles
        current={aboutTab}
        onPick={setAboutTab}
        width="2xl"
        footnote={
          <div className="mt-auto hidden flex-col gap-1.5 rounded-xl border border-line bg-surface p-3 md:flex">
            <span className="text-xs font-semibold">Em uma frase</span>
            <span className="text-xs leading-4.5 text-ink-3">
              Seu app depende de serviços que você não controla. Resiliência é
              decidir antes o que fazer quando eles falham.
            </span>
          </div>
        }
      />
    </div>
  );
}

/**
 * Modal com navegação lateral. Todas as seções ficam montadas (o texto está no HTML
 * do servidor); só a atual aparece, e a troca anima.
 */
function TabbedModal<T extends string>({
  open,
  onClose,
  titleId,
  eyebrow,
  title,
  sections,
  icons,
  tiles = false,
  current,
  onPick,
  width,
  footnote,
}: {
  open: boolean;
  onClose: () => void;
  titleId: string;
  eyebrow?: string;
  title: string;
  sections: Section<T>[];
  icons: Record<T, TablerIcon>;
  /** Ícone em ladrilho (Sobre) ou solto ao lado do rótulo (Como funciona). */
  tiles?: boolean;
  current: T;
  onPick: (id: T) => void;
  width: "lg" | "2xl";
  footnote?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      width={width}
      tall
    >
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <nav
          aria-labelledby={titleId}
          className="flex shrink-0 flex-col gap-1 border-b border-track bg-sunken px-3 py-4 md:w-60 md:border-r md:border-b-0 md:py-5"
        >
          <div className="mb-2 flex items-start gap-2 px-2">
            <div className="flex flex-1 flex-col gap-1">
              {eyebrow && (
                <p className="m-0 text-micro font-semibold tracking-wider text-muted uppercase">
                  {eyebrow}
                </p>
              )}
              <h2
                id={titleId}
                className="m-0 text-base leading-5.5 font-semibold"
              >
                {title}
              </h2>
            </div>
            <CloseButton onClose={onClose} className="md:hidden" />
          </div>
          <SideNav
            label="Seções"
            items={sections.map(({ id, label, sub }) => ({
              id,
              label,
              sub,
              icon: icons[id],
            }))}
            tiles={tiles}
            current={current}
            onPick={onPick}
          />
          {footnote}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="hidden justify-end px-3 pt-3 md:flex">
            <CloseButton onClose={onClose} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-7 md:px-8 md:pt-0">
            {sections.map((section) => (
              <section
                key={section.id}
                aria-label={section.label}
                hidden={section.id !== current}
                className="animate-rise"
              >
                {section.content}
              </section>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
