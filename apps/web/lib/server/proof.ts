import "server-only";
import type { Hash, PublicClient } from "viem";
import type { Deployment } from "@kese/shared/deployment";
import { storedEvents } from "./eventLog";

/**
 * Evidence for the "two separate callers" panel, read from the chain:
 * the signer (tx.from) of every kurtar() transaction seen in this scene, its block time,
 * and the MON balances of the demo and keeper addresses.
 * Transactions and block timestamps never change, so they are cached per process.
 */
const fromCache = new Map<string, string>();
const timeCache = new Map<bigint, bigint>();

export async function readProof(client: PublicClient, dep: Deployment) {
  const [latest, demoBal, bekciBal] = await Promise.all([
    client.getBlock({ blockTag: "latest" }),
    client.getBalance({ address: dep.demo }),
    client.getBalance({ address: dep.bekci }),
  ]);

  // Every kurtar() call emits TurBitti (roundEnded) once.
  const rounds = storedEvents(dep).filter((e) => e.kind === "roundEnded");

  await Promise.all(
    rounds.map(async (r) => {
      const tasks: Promise<unknown>[] = [];
      if (!fromCache.has(r.txHash)) {
        tasks.push(
          client
            .getTransaction({ hash: r.txHash as Hash })
            .then((tx) => fromCache.set(r.txHash, tx.from))
            .catch(() => undefined), // unknown for now; the next poll retries
        );
      }
      if (!timeCache.has(r.blockNumber)) {
        tasks.push(
          client
            .getBlock({ blockNumber: r.blockNumber })
            .then((b) => timeCache.set(r.blockNumber, b.timestamp))
            .catch(() => undefined),
        );
      }
      await Promise.all(tasks);
    }),
  );

  return {
    latestBlock: latest.number,
    latestTime: latest.timestamp,
    balances: { demo: demoBal, bekci: bekciBal },
    rounds: rounds.map((r) => ({
      txHash: r.txHash,
      from: fromCache.get(r.txHash) ?? null,
      blockNumber: r.blockNumber,
      time: timeCache.get(r.blockNumber) ?? null,
    })),
  };
}
