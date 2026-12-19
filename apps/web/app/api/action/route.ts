import { parseAction, runAction } from "@/lib/server/actions";
import { jsonResponse } from "@/lib/server/json";
import { getRuntime, READ_ONLY_MESSAGE } from "@/lib/server/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (getRuntime().readOnly) return jsonResponse({ error: READ_ONLY_MESSAGE }, 403);
  let req;
  try {
    req = parseAction(await request.json());
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 400);
  }
  try {
    return jsonResponse(await runAction(req));
  } catch (e) {
    const err = e as { shortMessage?: string; details?: string; name?: string; cause?: { name?: string; details?: string } };
    // Server-side diagnostics only; viem errors carry no secrets (keys never enter request bodies we log).
    console.error("[action]", req.action, err.name, "|", err.shortMessage, "|", err.details, "|", err.cause?.name, err.cause?.details);
    const msg = (e as Error).message.split("\n")[0] ?? "İşlem başarısız";
    return jsonResponse({ error: msg }, 500);
  }
}
