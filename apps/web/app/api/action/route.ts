import { parseAction, runAction } from "@/lib/server/actions";
import { jsonResponse } from "@/lib/server/json";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let req;
  try {
    req = parseAction(await request.json());
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 400);
  }
  try {
    return jsonResponse(await runAction(req));
  } catch (e) {
    const msg = (e as Error).message.split("\n")[0] ?? "İşlem başarısız";
    return jsonResponse({ error: msg }, 500);
  }
}
