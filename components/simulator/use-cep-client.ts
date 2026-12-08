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
 * Relógio para contagens regressivas. Começa em null (servidor e primeira pintura iguais)
 * e só passa a valer depois de montar. Também avança o circuito open → half_open.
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
