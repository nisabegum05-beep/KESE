"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MemberName } from "@kese/shared/members";
import type { ActionName, ApiState, EventDTO, TxPhase } from "@/lib/types";

const POLL_MS = 1500;

/** Polls /api/state and runs server-signed test actions with explicit pending/confirmed/failed phases. */
export function useKese() {
  const [data, setData] = useState<ApiState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tx, setTx] = useState<TxPhase>({ phase: "idle" });
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const body = (await res.json()) as ApiState | { error: string };
      if ("error" in body) throw new Error(body.error);
      setData(body);
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const run = useCallback(
    async (action: ActionName, member?: MemberName) => {
      if (inFlight.current) return; // never send the same action twice in a row
      inFlight.current = true;
      setTx({ phase: "pending", action, member });
      try {
        const res = await fetch("/api/action", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action, member }),
        });
        const body = (await res.json()) as { hash: string; status: string; events: EventDTO[] } | { error: string };
        if ("error" in body) throw new Error(body.error);
        if (body.status !== "success") throw new Error(`İşlem geri döndü: ${body.hash}`);
        setTx({ phase: "confirmed", action, hash: body.hash, events: body.events });
      } catch (e) {
        setTx({ phase: "failed", action, error: (e as Error).message });
      } finally {
        inFlight.current = false;
        void refresh();
      }
    },
    [refresh],
  );

  return { data, loadError, tx, run, refresh };
}
