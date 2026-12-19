import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Address } from "viem";

/** Shape written by contracts/script/Sahne.s.sol to contracts/deployments/<chainId>.json. */
export interface Deployment {
  chainId: number;
  donemBitis: number;
  baslangicBlok: number;
  tusd: Address;
  oracle: Address;
  havuz: Address;
  kese: Address;
  demo: Address;
  bekci: Address;
  ayse: Address;
  zeynep: Address;
  mehmet: Address;
}

export const MEMBER_NAMES = ["ayse", "zeynep", "mehmet"] as const;
export type MemberName = (typeof MEMBER_NAMES)[number];

export const MEMBER_LABELS: Record<MemberName, string> = { ayse: "Ayşe", zeynep: "Zeynep", mehmet: "Mehmet" };

/**
 * Loads the deployment manifest. Node-only (web server routes and keeper).
 * Resolution: KESE_DEPLOYMENTS_DIR, else <repo>/contracts/deployments found by walking up from cwd.
 */
export function loadDeployment(chainId: number, dir = process.env.KESE_DEPLOYMENTS_DIR): Deployment {
  const base = dir ? resolve(dir) : findDeploymentsDir(process.cwd());
  const raw = readFileSync(join(base, `${chainId}.json`), "utf8");
  const parsed = JSON.parse(raw) as Deployment;
  if (parsed.chainId !== chainId) throw new Error(`Deployment chainId ${parsed.chainId} != ${chainId}`);
  return parsed;
}

function findDeploymentsDir(start: string): string {
  let dir = resolve(start);
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, "contracts", "deployments");
    try {
      readFileSync(join(candidate, "10143.json"));
      return candidate;
    } catch {
      dir = resolve(dir, "..");
    }
  }
  throw new Error("contracts/deployments not found; set KESE_DEPLOYMENTS_DIR");
}

export function memberNameOf(dep: Deployment, address: string): MemberName | null {
  const a = address.toLowerCase();
  return MEMBER_NAMES.find((n) => dep[n].toLowerCase() === a) ?? null;
}
