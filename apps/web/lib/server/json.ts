import "server-only";
import { NextResponse } from "next/server";

/** JSON response with bigint values encoded as decimal strings (exact; the client parses with BigInt). */
export function jsonResponse(body: unknown, status = 200): NextResponse {
  const text = JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  return new NextResponse(text, { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
