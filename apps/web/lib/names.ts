import type { MemberName } from "@kese/shared/members";

/**
 * Display names shown in the web UI only. The on-chain contract stores no names; members are addresses.
 * Internal keys (ayse/zeynep/mehmet) stay unchanged because the demo keys are derived from them.
 */
export const DISPLAY_NAME: Record<MemberName, string> = { ayse: "Begüm", zeynep: "Sude", mehmet: "Feyza" };
