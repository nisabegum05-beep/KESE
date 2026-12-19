import { createWalletClient, type Hash, type PublicClient, type WalletClient } from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { keseAbi } from "@kese/shared/abi";
import { chainFor, txUrl } from "@kese/shared/chains";
import { createKesePublicClient, rpcTransport } from "@kese/shared/client";
import { MEMBER_LABELS, memberNameOf, type Deployment } from "@kese/shared/deployment";
import { decodeKeseLogs } from "@kese/shared/events";
import { formatHf, formatTusd } from "@kese/shared/format";
import { decision } from "@kese/shared/reasons";
import { readKeseState } from "@kese/shared/state";
import { decide, type KeeperDecision } from "./decide";

type Log = (msg: string) => void;

export interface KeeperOptions {
  rpcUrl: string;
  deployment: Deployment;
  privateKey: `0x${string}`;
  pollMs?: number;
  log?: Log;
}

/**
 * Independent keeper process. On every new block it reads the contract preview (`tara`), re-checks right
 * before sending (fresh preview + eth_call simulation), sends at most one `kurtar()` at a time and waits for
 * the receipt before evaluating again. It never fabricates results: everything it logs comes from receipts.
 */
export class Keeper {
  readonly account: PrivateKeyAccount;
  private readonly pub: PublicClient;
  private readonly wallet: WalletClient;
  private readonly dep: Deployment;
  private readonly log: Log;
  private readonly pollMs: number;
  private busy = false;
  private lastBlock = -1n;
  private lastIdle = "";
  private failures = 0;
  private stopFn: (() => void) | null = null;

  constructor(opts: KeeperOptions) {
    const chain = chainFor(opts.deployment.chainId, opts.rpcUrl);
    this.account = privateKeyToAccount(opts.privateKey);
    this.pub = createKesePublicClient(opts.deployment.chainId, opts.rpcUrl);
    this.wallet = createWalletClient({ chain, transport: rpcTransport(opts.rpcUrl), account: this.account });
    this.dep = opts.deployment;
    this.log = opts.log ?? ((m) => console.log(`[bekçi ${new Date().toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul" })}] ${m}`));
    this.pollMs = opts.pollMs ?? 1000;
  }

  start(): void {
    this.log(`başladı · adres ${this.account.address} · KESE ${this.dep.kese} · zincir ${this.dep.chainId}`);
    this.stopFn = this.pub.watchBlockNumber({
      pollingInterval: this.pollMs,
      emitOnBegin: true,
      onBlockNumber: (n) => void this.onBlock(n),
      onError: (e) => this.log(`RPC hatası (blok izleme): ${shortError(e)}`),
    });
  }

  stop(): void {
    this.stopFn?.();
  }

  /** One evaluation; exported for tests and for a single manual tick. */
  async onBlock(blockNumber: bigint): Promise<KeeperDecision | null> {
    if (blockNumber <= this.lastBlock) return null;
    if (this.busy) return { send: false, why: "busy" };
    this.lastBlock = blockNumber;
    this.busy = true;
    try {
      const state = await readKeseState(this.pub, this.dep);
      const d = decide(state.preview, { setupOpen: state.setupOpen, busy: false });
      if (!d.send) {
        this.idle(d.why, state.preview);
        return d;
      }
      // Re-check immediately before sending: fresh preview + simulation of the exact call.
      const fresh = await readKeseState(this.pub, this.dep);
      const d2 = decide(fresh.preview, { setupOpen: fresh.setupOpen, busy: false });
      if (!d2.send) {
        this.idle(d2.why, fresh.preview);
        return d2;
      }
      const { request } = await this.pub.simulateContract({
        address: this.dep.kese,
        abi: keseAbi,
        functionName: "kurtar",
        account: this.account,
      });
      this.lastIdle = "";
      this.log(`uygun aday ${d2.eligible} · kurtar() gönderiliyor`);
      const hash = await this.wallet.writeContract(request);
      // From here the transaction is on its way; a flaky RPC must not be reported as a failed rescue.
      this.log(`gönderildi: ${txUrl(this.dep.chainId, hash) ?? hash}`);
      this.failures = 0;
      await this.report(hash);
      return d2;
    } catch (e) {
      this.failures++;
      this.log(`hata (${this.failures}): ${shortError(e)} · sonraki blokta yeniden değerlendirilecek`);
      if (this.failures > 3) await sleep(Math.min(10_000, 1000 * this.failures));
      return null;
    } finally {
      this.busy = false;
    }
  }

  private async report(hash: Hash): Promise<void> {
    const link = txUrl(this.dep.chainId, hash) ?? hash;
    let receipt: Awaited<ReturnType<PublicClient["waitForTransactionReceipt"]>> | null = null;
    for (let attempt = 1; attempt <= RECEIPT_ATTEMPTS && !receipt; attempt++) {
      try {
        receipt = await this.pub.waitForTransactionReceipt({ hash, pollingInterval: 1000, timeout: 60_000 });
      } catch (e) {
        this.log(`makbuz okunamadı (${attempt}/${RECEIPT_ATTEMPTS}): ${shortError(e)}`);
        await sleep(1500 * attempt);
      }
    }
    if (!receipt) {
      this.log(`makbuz doğrulanamadı; işlem gönderildi, zincirden kontrol edin: ${link}`);
      return;
    }
    if (receipt.status !== "success") {
      this.log(`işlem başarısız: ${link}`);
      return;
    }
    for (const ev of decodeKeseLogs(receipt.logs)) {
      const who = MEMBER_LABELS[memberNameOf(this.dep, "member" in ev ? ev.member : "") ?? "ayse"];
      if (ev.kind === "rescued") {
        this.log(`✓ ${who}: borç ${formatTusd(ev.amount)} tUSD azaldı · HF ${formatHf(ev.hfBefore)} → ${formatHf(ev.hfAfter)} · bahşiş ${formatTusd(ev.tip)}`);
      } else if (ev.kind === "deferred") {
        this.log(`… ${who} bekliyor: ${decision(ev.reason).label}`);
      } else if (ev.kind === "roundEnded") {
        this.log(`tur ${ev.round} bitti · başarılı ${ev.successes} · kasa ${formatTusd(ev.treasury)} tUSD`);
      }
    }
    this.log(`makbuz: ${link}`);
  }

  private idle(why: string, preview: Awaited<ReturnType<typeof readKeseState>>["preview"]): void {
    const detail = preview?.entries.map((e) => `${memberNameOf(this.dep, e.member)}:${decision(e.reason).code}`).join(",") ?? "";
    const key = `${why}|${detail}`;
    if (key === this.lastIdle) return; // log only when the situation changes
    this.lastIdle = key;
    const text =
      why === "stale-price"
        ? "fiyat verisi bayat; sözleşme değerlendirmiyor, işlem gönderilmedi"
        : why === "setup-open"
          ? "kurulum açık; işlem gönderilmedi"
          : `uygulanabilir yardım yok, işlem gönderilmedi${detail ? ` (${detail})` : ""}`;
    this.log(text);
  }
}

const RECEIPT_ATTEMPTS = 4;

function shortError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.split("\n")[0]!.slice(0, 160);
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
