import { networkLabel } from "@kese/shared/chains";
import { readKeseState } from "@kese/shared/state";
import { jsonResponse } from "@/lib/server/json";
import { scanRecent } from "@/lib/server/eventLog";
import { getRuntime } from "@/lib/server/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { publicClient, deployment } = getRuntime();
    const state = await readKeseState(publicClient, deployment);
    const events = await scanRecent(publicClient, deployment, state.blockNumber);
    return jsonResponse({
      network: { chainId: deployment.chainId, label: networkLabel(deployment.chainId) },
      addresses: {
        kese: deployment.kese,
        havuz: deployment.havuz,
        oracle: deployment.oracle,
        tusd: deployment.tusd,
        demo: deployment.demo,
        bekci: deployment.bekci,
      },
      state,
      events,
    });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message.split("\n")[0] }, 503);
  }
}
