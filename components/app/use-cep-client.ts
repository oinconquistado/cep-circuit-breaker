"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CepClient } from "@/lib/cep/client";

/** Uma instância por aba. O estado vive fora do React e é lido por useSyncExternalStore. */
export function useCepClient() {
  const [client] = useState(() => new CepClient());
  const snapshot = useSyncExternalStore(
    client.subscribe,
    client.getSnapshot,
    client.getSnapshot,
  );
  return { client, snapshot };
}

/**
 * Relógio para contagens regressivas e para saber quais linhas do log são novas.
 * Começa em null (servidor e primeira pintura iguais) e só passa a valer depois de
 * montar. Também avança o circuito open → half_open.
 */
export function useNow(client: CepClient, intervalMs = 250) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => {
      setNow(Date.now());
      client.tick();
    }, intervalMs);
    return () => clearInterval(id);
  }, [client, intervalMs]);
  return now;
}

/** Uma linha só anima a entrada se nasceu há pouco: trocar de aba não faz tudo piscar. */
export const FRESH_MS = 1_200;
export function isFresh(atMs: number, now: number | null) {
  return now !== null && now - atMs < FRESH_MS;
}
