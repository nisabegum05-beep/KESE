"use client";

import { useEffect, useState } from "react";
import type { ProofDTO } from "@/lib/types";

const POLL_MS = 4000;

/**
 * Polls /api/proof (signers of kurtar() transactions, block time, MON balances).
 * Slower than the state poll: this data changes only when a transaction lands.
 * On error the last good value is kept and `error` is set, so the panel can say "bilinmiyor".
 */
export function useProof(trigger: string | undefined) {
  const [proof, setProof] = useState<ProofDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/proof", { cache: "no-store" });
        const body = (await res.json()) as ProofDTO | { error: string };
        if ("error" in body) throw new Error(body.error);
        if (alive) {
          setProof(body);
          setError(null);
        }
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    };
    void load();
    const t = setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
    // `trigger` (latest event key) forces an immediate reload when a new transaction appears.
  }, [trigger]);

  return { proof, error };
}
