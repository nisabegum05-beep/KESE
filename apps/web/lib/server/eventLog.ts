import "server-only";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Log, PublicClient } from "viem";
import { decodeKeseLogs, type KeseEvent } from "@kese/shared/events";
import type { Deployment } from "@kese/shared/deployment";

/**
 * Accumulates decoded Kese events so the UI can show rounds sent by anyone (including the keeper).
 * Monad testnet RPC serves eth_getLogs reliably only for small ranges, so each poll scans at most the
 * last 100 blocks after the previous scan. Events from the UI's own receipts are added directly.
 * Persisted to a gitignored local file so a dev-server restart keeps the timeline.
 */
const MAX_RANGE = 99n;

interface Store {
  key: string;
  lastScanned: bigint;
  events: Map<string, KeseEvent>;
}

let store: Store | null = null;

function fileFor(dep: Deployment) {
  return join(process.cwd(), `.kese-events-${dep.chainId}-${dep.kese.toLowerCase()}.json`);
}

/** Committed snapshot of decoded public chain events; lets a fresh deployment (e.g. Vercel) start with the timeline. */
function seedFor(dep: Deployment) {
  return join(process.cwd(), "seed", `events-${dep.chainId}-${dep.kese.toLowerCase()}.json`);
}

function load(dep: Deployment): Store {
  const key = `${dep.chainId}:${dep.kese}`;
  if (store?.key === key) return store;
  store = { key, lastScanned: 0n, events: new Map() };
  const f = [fileFor(dep), seedFor(dep)].find((p) => existsSync(p));
  if (f) {
    const saved = JSON.parse(readFileSync(f, "utf8"), (_k, v) =>
      typeof v === "string" && /^\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v,
    ) as { lastScanned: bigint; events: KeseEvent[] };
    store.lastScanned = saved.lastScanned;
    for (const e of saved.events) store.events.set(id(e), e);
  }
  return store;
}

function persist(dep: Deployment, s: Store) {
  const body = JSON.stringify({ lastScanned: s.lastScanned, events: [...s.events.values()] }, (_k, v) =>
    typeof v === "bigint" ? `${v}n` : v,
  );
  try {
    writeFileSync(fileFor(dep), body);
  } catch {
    // Read-only filesystem (Vercel): keep the timeline in memory only.
  }
}

const id = (e: KeseEvent) => `${e.txHash}:${e.logIndex}`;

export function addReceiptLogs(dep: Deployment, logs: Log[]): KeseEvent[] {
  const s = load(dep);
  const decoded = decodeKeseLogs(logs.filter((l) => l.address.toLowerCase() === dep.kese.toLowerCase()));
  for (const e of decoded) s.events.set(id(e), e);
  persist(dep, s);
  return decoded;
}

/** Events already collected (no RPC call). Used by /api/proof so it never adds a second log scan. */
export function storedEvents(dep: Deployment): KeseEvent[] {
  return [...load(dep).events.values()];
}

export async function scanRecent(client: PublicClient, dep: Deployment, latest: bigint): Promise<KeseEvent[]> {
  const s = load(dep);
  const windowStart = latest > MAX_RANGE ? latest - MAX_RANGE : 0n;
  const from = s.lastScanned > 0n && latest - s.lastScanned <= MAX_RANGE ? s.lastScanned + 1n : windowStart;
  if (from <= latest) {
    try {
      const logs = await client.getLogs({ address: dep.kese, fromBlock: from, toBlock: latest });
      for (const e of decodeKeseLogs(logs)) s.events.set(id(e), e);
      s.lastScanned = latest;
      persist(dep, s);
    } catch {
      // RPC hiccup: keep previous events; the next poll retries the window.
    }
  }
  return [...s.events.values()].sort((a, b) =>
    a.blockNumber === b.blockNumber ? a.logIndex - b.logIndex : a.blockNumber < b.blockNumber ? -1 : 1,
  );
}
