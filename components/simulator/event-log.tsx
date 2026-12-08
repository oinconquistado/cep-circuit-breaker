"use client";

import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
  IconInfoCircle,
  IconSparkles,
} from "@tabler/icons-react";
import { Icon } from "@/components/icon";
import { Card, PROVIDER_TEXT } from "@/components/ui";
import type { LogEvent, LogLevel } from "@/lib/cep/client";
import { PROVIDER_BY_ID } from "@/lib/cep/providers";

const LEVEL: Record<
  LogLevel,
  { icon: typeof IconInfoCircle; className: string; label: string }
> = {
  info: { icon: IconInfoCircle, className: "text-faint", label: "info" },
  success: { icon: IconCircleCheck, className: "text-ok", label: "sucesso" },
  warn: { icon: IconAlertTriangle, className: "text-warn", label: "aviso" },
  error: { icon: IconCircleX, className: "text-bad", label: "erro" },
};

const time = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function EventLog({ events }: { events: LogEvent[] }) {
  return (
    <Card
      title="Log de eventos"
      action={
        <span className="text-xs text-muted">{events.length} eventos</span>
      }
    >
      {events.length === 0 ? (
        <p className="text-sm text-muted">
          As decisões do circuito, cota e failover aparecem aqui.
        </p>
      ) : (
        <ol
          className="flex max-h-128 flex-col gap-1.5 overflow-y-auto pr-1 text-xs"
          aria-live="polite"
        >
          {events.map((event) => {
            const level = LEVEL[event.level];
            return (
              <li
                key={event.id}
                className="flex gap-2 border-b border-line pb-1.5 last:border-0"
              >
                <span
                  className={`mt-px ${level.className}`}
                  title={level.label}
                >
                  <Icon as={level.icon} className="size-3.5" />
                  <span className="sr-only">{level.label}</span>
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <div className="flex items-center gap-1.5 text-faint">
                    <time dateTime={event.at} className="font-mono">
                      {time.format(new Date(event.at))}
                    </time>
                    {event.provider && (
                      <span
                        className={`font-medium ${PROVIDER_TEXT[event.provider]}`}
                      >
                        {PROVIDER_BY_ID[event.provider].name}
                      </span>
                    )}
                    {event.simulated && (
                      <span className="inline-flex items-center gap-0.5 text-accent">
                        <Icon as={IconSparkles} className="size-3" />
                        simulado
                      </span>
                    )}
                  </div>
                  <p className="text-ink">{event.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
