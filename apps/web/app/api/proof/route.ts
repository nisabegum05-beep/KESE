import { jsonResponse } from "@/lib/server/json";
import { readProof } from "@/lib/server/proof";
import { getRuntime } from "@/lib/server/runtime";

export const dynamic = "force-dynamic";

/** Read-only: who signed each kurtar() transaction, block times and MON balances. Sends nothing. */
export async function GET() {
  try {
    const { publicClient, deployment } = getRuntime();
    return jsonResponse(await readProof(publicClient, deployment));
  } catch (e) {
    return jsonResponse({ error: (e as Error).message.split("\n")[0] }, 503);
  }
}
