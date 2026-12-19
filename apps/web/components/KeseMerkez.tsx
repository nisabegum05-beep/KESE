"use client";

import { useEffect, useRef, useState } from "react";
import { formatPrice8, formatTusd } from "@kese/shared/format";
import type { ApiState, EventDTO, StateDTO, TxPhase } from "@/lib/types";
import { ago, callerKind, nameOf, pct } from "@/lib/view";
import { PreviewBox } from "./PreviewBox";
import { TxLink } from "./TxLink";

/** The woven strip is confined to the mouth of the pouch. */
function PouchSvg() {
  return (
    <svg className="pouch-svg" viewBox="0 0 400 420" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id="kilimP" width="36" height="36" patternUnits="userSpaceOnUse">
          <rect width="36" height="36" fill="#a8322a" />
          <path d="M18 2l16 16-16 16L2 18z" fill="#1f2a44" />
          <path d="M18 8l10 10-10 10L8 18z" fill="#b8652f" />
          <path d="M18 13l5 5-5 5-5-5z" fill="#f6eedf" />
          <path d="M0 0l6 0-6 6zM36 0l-6 0 6 6zM0 36l6 0-6-6zM36 36l-6 0 6-6z" fill="#c89b2c" />
        </pattern>
      </defs>
      <path d="M43 24Q200 8 357 24L347 51C366 96 395 261 385 359Q382 407 200 411Q18 407 15 359C5 261 34 96 53 51Z" fill="#f3e4c8" stroke="#76573f" strokeWidth="1.6" />
      <path d="M45 27Q200 12 355 27L352 39Q200 24 48 39Z" fill="url(#kilimP)" />
      <path d="M53 48q-19 2-23 25m317-25q19 2 23 25" fill="none" stroke="#896344" strokeWidth="2" />
      <path d="m30 69-7 15 10 2zm340 0 7 15-10 2z" fill="#a85436" />
    </svg>
  );
}

type NodeKey = "price" | "manual" | "repaid" | "keeper";

interface RingNode {
  key: NodeKey;
  title: string;
  value: string | null; // null = no event yet
  sub: string | null;
  txHash: string | null;
  stamp: string | null; // changes when a new receipt/event arrives
}

function latest<T extends EventDTO["kind"]>(events: EventDTO[], kind: T, pred: (e: Extract<EventDTO, { kind: T }>) => boolean = () => true) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i] as EventDTO;
    if (e.kind === kind && pred(e as Extract<EventDTO, { kind: T }>)) return e as Extract<EventDTO, { kind: T }>;
  }
  return null;
}

/** Nodes are built only from chain reads and decoded contract events. No timers, no fixed results. */
function ringNodes(s: StateDTO, events: EventDTO[], addresses: ApiState["addresses"], now: number, priceTx: string | null): RingNode[] {
  const manual = latest(events, "rescued", (e) => callerKind(e.caller, addresses) !== "keeper");
  const keeper = latest(events, "rescued", (e) => callerKind(e.caller, addresses) === "keeper");
  const repaid = latest(events, "repaid");
  return [
    {
      key: "price",
      title: "Test fiyatı",
      value: `${formatPrice8(s.price8)} $`,
      sub: `güncellendi ${ago(now - Number(s.priceUpdatedAt))}`,
      txHash: priceTx,
      stamp: s.priceUpdatedAt,
    },
    {
      key: "manual",
      title: "Yardım",
      value: manual ? `${nameOf(s.members, manual.member)} ${formatTusd(manual.amount)} tUSD` : null,
      sub: manual ? `Tur ${manual.round}` : null,
      txHash: manual?.txHash ?? null,
      stamp: manual ? `${manual.txHash}:${manual.logIndex}` : null,
    },
    {
      key: "repaid",
      title: "Geri ödeme",
      value: repaid ? `${nameOf(s.members, repaid.member)} ${formatTusd(repaid.amount)} tUSD` : null,
      sub: repaid ? `kasa ${formatTusd(repaid.treasury)}` : null,
      txHash: repaid?.txHash ?? null,
      stamp: repaid ? `${repaid.txHash}:${repaid.logIndex}` : null,
    },
    {
      key: "keeper",
      title: "Bekçi yardımı",
      value: keeper ? `${nameOf(s.members, keeper.member)} ${formatTusd(keeper.amount)} tUSD` : null,
      sub: keeper ? `Tur ${keeper.round}` : null,
      txHash: keeper?.txHash ?? null,
      stamp: keeper ? `${keeper.txHash}:${keeper.logIndex}` : null,
    },
  ];
}

/** Remembers each node's stamp; a node glows for 4 s when its stamp changes after the first render. */
function useGlow(nodes: RingNode[]) {
  const seen = useRef<Map<NodeKey, string | null> | null>(null);
  const [glow, setGlow] = useState<Set<NodeKey>>(new Set());
  const sig = nodes.map((n) => `${n.key}=${n.stamp}`).join("|");
  useEffect(() => {
    if (seen.current === null) {
      seen.current = new Map(nodes.map((n) => [n.key, n.stamp]));
      return;
    }
    const changed = nodes.filter((n) => n.stamp !== null && seen.current?.get(n.key) !== n.stamp).map((n) => n.key);
    for (const n of nodes) seen.current.set(n.key, n.stamp);
    if (changed.length === 0) return;
    setGlow(new Set(changed));
    const t = setTimeout(() => setGlow(new Set()), 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return glow;
}

interface Props {
  chainId: number;
  s: StateDTO;
  events: EventDTO[];
  addresses: ApiState["addresses"];
  now: number;
  tx: TxPhase;
  dropHash?: string;
}

export function KeseMerkez({ chainId, s, events, addresses, now, tx, dropHash }: Props) {
  const k0 = BigInt(s.k0);
  const treasury = BigInt(s.treasury);
  const scale = (k0 > treasury ? k0 : treasury) + k0 / 20n;
  const half = k0 / 2n;
  const used = BigInt(s.openRisk) + BigInt(s.realisedRisk);
  const budget = BigInt(s.riskBudget);
  const below = treasury * 2n < k0;

  // Price-drop receipts are known only for transactions sent from this page.
  const priceTx = tx.phase === "confirmed" && (tx.action === "priceDrop" || tx.action === "refreshPrice") ? tx.hash : null;
  const nodes = ringNodes(s, events, addresses, now, priceTx);
  if (dropHash || (tx.phase === "confirmed" && tx.action === "priceDrop")) {
    const price = nodes.find(n => n.key === "price");
    if (price) { price.title = "Fiyat düştü"; price.txHash = tx.phase === "confirmed" && tx.action === "priceDrop" ? tx.hash : dropHash ?? null; }
  }
  const glow = useGlow(nodes);

  return (
    <div className="kese-merkez">
      <div className="event-strip">
      {nodes.map((n) => (
        <div key={n.key} className={`ring-node pos-${n.key} ${n.value ? "on" : "off"} ${glow.has(n.key) ? "glow" : ""}`}>
          <span className="ring-title">{n.title}</span>
          {n.value ? (
            <>
              <strong className="num">{n.value}</strong>
              {n.sub ? <span className="ring-sub num">{n.sub}</span> : null}
              {n.txHash ? <TxLink chainId={chainId} hash={n.txHash} compact /> : null}
            </>
          ) : (
            <span className="ring-sub">henüz yok</span>
          )}
        </div>
      ))}

      </div>
      <div className="pouch">
        <PouchSvg />
        <div className="pouch-panel">
          <span className="eyebrow">Kasa</span>
          <span className="treasury-value num">
            {formatTusd(treasury)} <small>tUSD</small>
          </span>
          <div className="tbar" role="img" aria-label={`Kasa ${formatTusd(treasury)} tUSD; yarı çizgi ${formatTusd(half)}; K0 ${formatTusd(k0)}`}>
            <div className={`tbar-fill ${below ? "below" : ""}`} style={{ width: `${pct(treasury, scale)}%` }} />
            <div className="tmark half" style={{ left: `${pct(half, scale)}%` }}>
              <span>yarı {formatTusd(half)}</span>
            </div>
            <div className="tmark k0" style={{ left: `${pct(k0, scale)}%` }}>
              <span>K0 {formatTusd(k0)}</span>
            </div>
          </div>
          <p className="hint">Daha önce yardım alan üye, kasa yarı çizgisinin ({formatTusd(half)} tUSD) üstündeyse tekrar yardım alır.</p>
          <div className="risk-head">
            <span className="eyebrow">Ortak risk · K0×%10</span>
            <span className="num">
              {formatTusd(used)} / {formatTusd(budget)}
            </span>
          </div>
          <div className="meter">
            <div className="meter-fill red" style={{ width: `${pct(used, budget)}%` }} />
          </div>
          <PreviewBox s={s} members={s.members} />
        </div>
      </div>
    </div>
  );
}
